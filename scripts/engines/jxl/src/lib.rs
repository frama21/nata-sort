//! C-ABI wrapper over jxl-rs for NATA (no wasm-bindgen). One instance, one call at a time; the JS glue copies the
//! input in, calls `rj_info` or `rj_decode`, then copies the results out. Buffers and the decoder are reused.

use std::cell::RefCell;

use jxl::api::{
    Endianness, Event, ExtraChannel, JxlBasicInfo, JxlBitDepth, JxlColorEncoding, JxlColorProfile, JxlColorType, JxlDataFormat, JxlDecoder,
    JxlDecoderOptions, JxlOutputBuffer, JxlPixelFormat, JxlPrimaries, JxlTransferFunction, JxlWhitePoint,
    ProfileLevel,
};

#[derive(Default)]
struct State {
    input: Vec<u8>,
    // u32 backing keeps rows aligned for u16/f16/f32.
    output: Vec<u32>,
    output_len: usize,
    icc: Vec<u8>,
    error: String,
    // width, height, bits, float, channels, alpha, orientation, xyb, animated, premultiplied,
    // encoding kind, primaries, white point, transfer, gamma (f32 bits)
    meta: [u32; 15],
    decoder: Option<(bool, usize, JxlDecoder)>,
}

thread_local!(static STATE: RefCell<State> = RefCell::default());

fn with<T>(f: impl FnOnce(&mut State) -> T) -> T {
    STATE.with(|s| f(&mut s.borrow_mut()))
}

/// Returns a buffer of `len` bytes for the file, or null when it cannot be allocated.
#[unsafe(no_mangle)]
pub extern "C" fn rj_input(len: usize) -> *mut u8 {
    with(|s| {
        s.input.clear();
        if s.input.try_reserve_exact(len).is_err() {
            return std::ptr::null_mut();
        }
        s.input.resize(len, 0);
        s.input.as_mut_ptr()
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn rj_meta() -> *const u32 {
    with(|s| s.meta.as_ptr())
}
#[unsafe(no_mangle)]
pub extern "C" fn rj_data() -> *const u32 {
    with(|s| s.output.as_ptr())
}
#[unsafe(no_mangle)]
pub extern "C" fn rj_data_len() -> usize {
    with(|s| s.output_len)
}
#[unsafe(no_mangle)]
pub extern "C" fn rj_icc() -> *const u8 {
    with(|s| s.icc.as_ptr())
}
#[unsafe(no_mangle)]
pub extern "C" fn rj_icc_len() -> usize {
    with(|s| s.icc.len())
}
#[unsafe(no_mangle)]
pub extern "C" fn rj_error() -> *const u8 {
    with(|s| s.error.as_ptr())
}
#[unsafe(no_mangle)]
pub extern "C" fn rj_error_len() -> usize {
    with(|s| s.error.len())
}

/// Headers only. Returns 0, or 1 with the message in `rj_error`.
#[unsafe(no_mangle)]
pub extern "C" fn rj_info(max_pixels: usize) -> u32 {
    with(|s| report(s, |s| run(s, None, false, max_pixels)))
}

/// `format`: 0 u8, 1 u16, 2 f16, 3 f32. `channels`: 1, 3 or 4. Returns 0, or 1 with the message in `rj_error`.
#[unsafe(no_mangle)]
pub extern "C" fn rj_decode(format: u32, channels: u32, apply_orientation: u32, max_pixels: usize) -> u32 {
    with(|s| report(s, |s| run(s, Some((format, channels as usize)), apply_orientation != 0, max_pixels)))
}

fn report(s: &mut State, f: impl FnOnce(&mut State) -> Result<(), String>) -> u32 {
    s.error.clear();
    s.icc.clear();
    s.output_len = 0;
    match f(s) {
        Ok(()) => 0,
        Err(e) => {
            s.error = e;
            s.decoder = None;
            1
        }
    }
}

fn run(s: &mut State, want: Option<(u32, usize)>, orient: bool, max_pixels: usize) -> Result<(), String> {
    let mut decoder = match s.decoder.take() {
        Some((o, m, mut d)) if o == orient && m == max_pixels => {
            d.reset();
            d
        }
        _ => {
            let mut options = JxlDecoderOptions::default();
            options.adjust_orientation = orient;
            // Counts padded width * height * (3 + extra channels), also for internal frames.
            options.sample_limit = Some(max_pixels.saturating_mul(8).max(1 << 20));
            options.max_profile_level = ProfileLevel::Main10;
            JxlDecoder::new(options)
        }
    };
    let input = std::mem::take(&mut s.input);
    let result = decode(s, &mut decoder, &input, want, max_pixels);
    s.input = input;
    s.decoder = Some((orient, max_pixels, decoder));
    result
}

fn step(decoder: &mut JxlDecoder, input: &mut &[u8], buffers: Option<&mut [JxlOutputBuffer]>) -> Result<Event, String> {
    let before = input.len();
    let event = decoder.process(input, buffers, None).map_err(|e| e.to_string())?;
    if matches!(event, Event::NeedMoreInput { .. }) && (input.is_empty() || input.len() == before) {
        return Err("truncated JPEG XL data".into());
    }
    Ok(event)
}

fn decode(
    s: &mut State,
    decoder: &mut JxlDecoder,
    mut input: &[u8],
    want: Option<(u32, usize)>,
    max_pixels: usize,
) -> Result<(), String> {
    while step(decoder, &mut input, None)? != Event::BasicInfo {}
    let info: JxlBasicInfo = decoder.basic_info().ok_or("no image header")?.clone();
    let profile = decoder.embedded_color_profile().ok_or("no colour profile")?.clone();
    let (width, height) = info.size;
    if width.checked_mul(height).is_none_or(|n| n > max_pixels) {
        return Err(format!("image of {width}x{height} exceeds the limit of {max_pixels} pixels"));
    }
    let gray = match &profile {
        JxlColorProfile::Simple(e) => e.channels() == 1,
        JxlColorProfile::Icc(icc) => icc.get(16..20) == Some(b"GRAY".as_slice()),
    };
    let alpha = info.extra_channels.iter().find(|c| c.ec_type == ExtraChannel::Alpha);
    s.meta = [
        width as u32,
        height as u32,
        info.bit_depth.bits_per_sample(),
        matches!(info.bit_depth, JxlBitDepth::Float { .. }) as u32,
        if gray { 1 } else { 3 },
        alpha.is_some() as u32,
        info.orientation as u32,
        !info.uses_original_profile as u32,
        info.animation.is_some() as u32,
        alpha.is_some_and(|a| a.alpha_associated) as u32,
        0,
        0,
        0,
        0,
        0,
    ];
    let Some((format, channels)) = want else {
        describe(s, &profile);
        return Ok(());
    };

    if channels == 1 && !gray {
        return Err("1 channel requested from a colour image".into());
    }
    let with_alpha = channels == 4 && alpha.is_some();
    let bits = info.bit_depth.bits_per_sample();
    let float = matches!(info.bit_depth, JxlBitDepth::Float { .. });
    let endianness = Endianness::native();
    // `one` is the opaque alpha value in the output encoding.
    let (data_format, size, one): (_, usize, u32) = match format {
        0 => (JxlDataFormat::U8 { bit_depth: 8 }, 1, 255),
        1 => {
            // Integer files keep their own sample range, so lossless values come back unchanged.
            if !float && bits > 16 {
                return Err(format!("{bits}-bit integer samples do not fit u16"));
            }
            let bit_depth = if float { 16 } else { bits as u8 };
            (JxlDataFormat::U16 { endianness, bit_depth }, 2, (1u32 << bit_depth) - 1)
        }
        2 => (JxlDataFormat::F16 { endianness }, 2, 0x3c00),
        3 => (JxlDataFormat::F32 { endianness }, 4, 1f32.to_bits()),
        _ => return Err("unknown output format".into()),
    };
    let color_type = match (gray, with_alpha) {
        (true, false) => JxlColorType::Grayscale,
        (true, true) => JxlColorType::GrayscaleAlpha,
        (false, false) => JxlColorType::Rgb,
        (false, true) => JxlColorType::Rgba,
    };
    decoder
        .set_pixel_format(JxlPixelFormat {
            color_type,
            color_data_format: Some(data_format),
            extra_channel_format: vec![None; info.extra_channels.len()],
        })
        .map_err(|e| e.to_string())?;
    // For XYB files this differs from the embedded profile when that one is ICC (output is then sRGB).
    let output_profile = decoder.output_color_profile().ok_or("no output profile")?.clone();
    describe(s, &output_profile);

    let src = color_type.samples_per_pixel();
    let pixels = width * height;
    let len = pixels.checked_mul(channels * size).ok_or("image too large")?;
    let words = len.div_ceil(4);
    s.output.clear();
    s.output.try_reserve_exact(words).map_err(|_| "out of memory")?;
    s.output.resize(words, 0);
    // SAFETY: the u32 buffer holds at least `len` initialised bytes.
    let bytes = unsafe { std::slice::from_raw_parts_mut(s.output.as_mut_ptr().cast::<u8>(), len) };
    let row = width * src * size;
    loop {
        let mut buffers = [JxlOutputBuffer::new(&mut bytes[..row * height], height, row)];
        if let Event::FrameComplete { .. } = step(decoder, &mut input, Some(&mut buffers))? {
            break;
        }
        if input.is_empty() && decoder.file_length().is_some() {
            return Err("no visible frame".into());
        }
    }
    if src != channels {
        expand(bytes, pixels, src, channels, size, &one.to_le_bytes()[..size]);
    }
    s.output_len = len;
    Ok(())
}

/// Widens interleaved pixels in place, back to front: gray is replicated, a missing alpha is opaque.
fn expand(bytes: &mut [u8], pixels: usize, src: usize, dst: usize, size: usize, opaque: &[u8]) {
    for i in (0..pixels).rev() {
        let mut pixel = [0u8; 16];
        pixel[..src * size].copy_from_slice(&bytes[i * src * size..(i + 1) * src * size]);
        for c in 0..dst {
            let from = match (src, c) {
                (_, 3) if src == 2 => Some(1),
                (_, 3) => None,
                (1 | 2, _) => Some(0),
                _ => Some(c),
            };
            let at = (i * dst + c) * size;
            bytes[at..at + size]
                .copy_from_slice(from.map_or(opaque, |f| &pixel[f * size..(f + 1) * size]));
        }
    }
}

fn describe(s: &mut State, profile: &JxlColorProfile) {
    if let Some(icc) = profile.try_as_icc() {
        s.icc.extend_from_slice(&icc);
    }
    let JxlColorProfile::Simple(encoding) = profile else { return };
    let white = |w: &JxlWhitePoint| match w {
        JxlWhitePoint::D65 => 1,
        JxlWhitePoint::E => 2,
        JxlWhitePoint::DCI => 3,
        JxlWhitePoint::Chromaticity { .. } => 0,
    };
    let (kind, primaries, white_point, transfer) = match encoding {
        JxlColorEncoding::RgbColorSpace { white_point, primaries, transfer_function, .. } => {
            let p = match primaries {
                JxlPrimaries::SRGB => 1,
                JxlPrimaries::BT2100 => 2,
                JxlPrimaries::P3 => 3,
                JxlPrimaries::Chromaticities { .. } => 0,
            };
            (1, p, white(white_point), Some(transfer_function))
        }
        JxlColorEncoding::GrayscaleColorSpace { white_point, transfer_function, .. } => {
            (2, 0, white(white_point), Some(transfer_function))
        }
        JxlColorEncoding::XYB { .. } => (3, 0, 0, None),
    };
    let (tf, gamma) = match transfer {
        Some(JxlTransferFunction::Gamma(g)) => (0, g.to_bits()),
        Some(JxlTransferFunction::BT709) => (1, 0),
        Some(JxlTransferFunction::Linear) => (2, 0),
        Some(JxlTransferFunction::SRGB) => (3, 0),
        Some(JxlTransferFunction::PQ) => (4, 0),
        Some(JxlTransferFunction::DCI) => (5, 0),
        Some(JxlTransferFunction::HLG) => (6, 0),
        None => (0, 0),
    };
    s.meta[10..].copy_from_slice(&[kind, primaries, white_point, tf, gamma]);
}
