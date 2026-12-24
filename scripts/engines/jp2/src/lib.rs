//! C-ABI wrapper over hayro-jpeg2000 for NATA (no wasm-bindgen). The JS glue makes a fresh instance for every call,
//! so nothing here is freed and a trap leaves no state behind.

use hayro_jpeg2000::{ColorSpace, DecodeSettings, DecoderContext, Image};

const JP2_MAGIC: &[u8] = b"\x00\x00\x00\x0CjP  ";
const J2K_MAGIC: &[u8] = b"\xFF\x4F\xFF\x51";
const UNKNOWN: u32 = 0;
const SRGB: u32 = 1;
const GREY: u32 = 2;
const YCC: u32 = 3;
const CMYK: u32 = 4;

/// What hayro's public API does not tell: read from the SIZ, COD/COC markers and the JP2 colour boxes.
struct Head<'a> {
    codestream: &'a [u8],
    components: usize,
    bits: u32,
    signed: bool,
    /// dx0, dy0, dx1
    sampling: (u8, u8, u8),
    resolutions: u32,
    enum_cs: Option<u32>,
    palette: bool,
}

#[derive(Default)]
struct Out {
    width: u32,
    height: u32,
    components: u32,
    bits: u32,
    signed: u32,
    space: u32,
    alpha: u32,
    resolutions: u32,
    icc: Vec<u8>,
    data: Vec<u8>,
}

fn be(data: &[u8], at: usize, len: usize) -> Option<u64> {
    Some(data.get(at..at.checked_add(len)?)?.iter().fold(0, |v, &b| (v << 8) | u64::from(b)))
}

/// Calls `visit(type, payload)` for every box; a length that runs past the end is cut there.
fn boxes<'a>(mut data: &'a [u8], visit: &mut dyn FnMut(&[u8], &'a [u8])) {
    while data.len() >= 8 {
        let (mut head, mut len) = (8usize, be(data, 0, 4).unwrap_or(0) as usize);
        if len == 1 {
            head = 16;
            len = be(data, 8, 8).map_or(0, |v| usize::try_from(v).unwrap_or(usize::MAX));
        } else if len == 0 {
            len = data.len();
        }
        let len = len.min(data.len());
        if len < head {
            return;
        }
        visit(&data[4..8], &data[head..len]);
        data = &data[len..];
    }
}

fn head(file: &[u8]) -> Result<Head<'_>, String> {
    let (mut codestream, mut enum_cs, mut colr_seen, mut palette) = (None, None, false, false);
    if file.starts_with(JP2_MAGIC) {
        boxes(file, &mut |kind, body| match kind {
            b"jp2c" if codestream.is_none() => codestream = Some(body),
            b"jp2h" => boxes(body, &mut |kind, body| match kind {
                b"colr" if !colr_seen => {
                    colr_seen = true;
                    if body.first() == Some(&1) {
                        enum_cs = be(body, 3, 4).map(|v| v as u32);
                    }
                }
                b"pclr" => palette = true,
                _ => {}
            }),
            _ => {}
        });
    } else if file.starts_with(J2K_MAGIC) {
        codestream = Some(file);
    } else {
        return Err("not a JPEG 2000 file".into());
    }
    let cs = codestream.filter(|c| c.starts_with(J2K_MAGIC)).ok_or("invalid header")?;
    let parse = || -> Option<Head<'_>> {
        let components = be(cs, 40, 2)? as usize;
        let ssiz = *cs.get(42)?;
        let sampling = (*cs.get(43)?, *cs.get(44)?, if components > 1 { *cs.get(46)? } else { 1 });
        let mut resolutions = u32::MAX;
        let mut at = 4 + be(cs, 4, 2)? as usize;
        loop {
            let marker = be(cs, at, 2)?;
            if marker == 0xFF90 {
                break;
            }
            let len = be(cs, at + 2, 2)? as usize;
            // Offset of the decomposition level count in a COD or COC segment.
            let levels = match marker {
                0xFF52 => Some(at + 9),
                0xFF53 => Some(at + if components > 256 { 7 } else { 6 }),
                _ => None,
            };
            if let Some(levels) = levels {
                resolutions = resolutions.min(u32::from(*cs.get(levels)?) + 1);
            }
            at += 2 + len;
        }
        Some(Head {
            codestream: cs,
            components,
            bits: u32::from(ssiz & 0x7F) + 1,
            signed: ssiz & 0x80 != 0,
            sampling,
            resolutions: if resolutions == u32::MAX { 1 } else { resolutions },
            enum_cs,
            palette,
        })
    };
    // hayro's strict mode rejects some valid files (12-bit ones from opj_compress) and its lenient mode returns a
    // partial picture for a cut file, so completeness is checked here: a codestream ends with the EOC marker.
    let end = cs.iter().rposition(|&b| b != 0).map_or(0, |i| i + 1);
    if !cs[..end].ends_with(&[0xFF, 0xD9]) {
        return Err("truncated file".into());
    }
    parse().ok_or_else(|| "invalid header".into())
}

/// The same colour-space guess as opj_decompress (a raw codestream does not declare one).
fn space(head: &Head, n: usize, icc_channels: Option<u8>) -> u32 {
    let (dx0, dy0, dx1) = head.sampling;
    match head.enum_cs {
        _ if n >= 3 && head.enum_cs == Some(18) => YCC,
        _ if n == 3 && dx0 == dy0 && dx1 != 1 => YCC,
        _ if n <= 2 => GREY,
        // 13 is YCCK, which hayro turns into CMYK.
        Some(12 | 13) => CMYK,
        Some(24) => UNKNOWN,
        _ if icc_channels == Some(4) => CMYK,
        _ => SRGB,
    }
}

fn run(file: &[u8], decode: bool, reduce: u32, max_pixels: u64) -> Result<Out, String> {
    let head = head(file)?;
    if !head.palette && !(1..=4).contains(&head.components) {
        return Err("unsupported component count".into());
    }
    if !(1..=16).contains(&head.bits) {
        return Err("unsupported bit depth".into());
    }
    let raw = file.starts_with(J2K_MAGIC);
    let ycc = space(&head, head.components, None) == YCC;
    // Decoding the bare codestream stops hayro from converting YCC in floating point; it is done below instead.
    let bare = raw || (ycc && !head.palette);
    let mut settings = DecodeSettings::default();
    let open = |settings: &DecodeSettings| {
        if bare {
            let colours = match head.components {
                2 => 1,
                4 => 3,
                n => n as u8,
            };
            Image::from_codestream(head.codestream, colours, settings)
        } else {
            Image::new(file, settings)
        }
    };
    let mut image = open(&settings).map_err(|e| e.to_string())?;
    let (full_width, full_height) = (image.width(), image.height());
    if full_width == 0 || full_height == 0 {
        return Err("empty image".into());
    }
    let n = if head.palette {
        usize::from(image.color_space().num_channels()) + usize::from(image.has_alpha())
    } else {
        head.components
    };
    let (icc, icc_channels) = match image.color_space() {
        ColorSpace::Icc { profile, num_channels } => (profile.clone(), Some(*num_channels)),
        _ => (Vec::new(), None),
    };
    let space = space(&head, n, icc_channels);
    let mut out = Out {
        width: full_width,
        height: full_height,
        components: n as u32,
        bits: head.bits,
        signed: u32::from(head.signed),
        space,
        alpha: u32::from(n == 2 || (n == 4 && space != CMYK)),
        resolutions: head.resolutions,
        icc,
        data: Vec::new(),
    };
    if !decode {
        return Ok(out);
    }

    let reduce = reduce.min(head.resolutions - 1).min(full_width.min(full_height).ilog2());
    if reduce > 0 {
        settings.target_resolution = Some((full_width >> reduce, full_height >> reduce));
        image = open(&settings).map_err(|e| e.to_string())?;
    }
    let (width, height) = (image.width(), image.height());
    let pixels = u64::from(width) * u64::from(height);
    if pixels == 0 || pixels > max_pixels {
        return Err("image exceeds maxPixels".into());
    }
    let pixels = pixels as usize;

    let mut context = DecoderContext::default();
    let decoded = image.decode(&mut context).map_err(|e| e.to_string())?;
    let planes = decoded.components();
    let n = planes.len();
    if !(1..=4).contains(&n) {
        return Err("unsupported component count".into());
    }
    let bits = u32::from(planes[0].bit_depth());
    if !(1..=16).contains(&bits) {
        return Err("unsupported bit depth".into());
    }
    if planes.iter().any(|p| u32::from(p.bit_depth()) != bits) {
        return Err("mixed component depths are not supported".into());
    }
    if planes.iter().any(|p| p.samples().len() < pixels) {
        return Err("unsupported component layout".into());
    }

    let wide = bits > 8;
    let size = pixels.checked_mul(n << usize::from(wide)).ok_or("image too large")?;
    out.data.try_reserve_exact(size).map_err(|_| "out of memory")?;
    let max = (1i32 << bits) - 1;
    let convert = bare && space == YCC && n >= 3;
    let mut px = [0i32; 4];
    for i in 0..pixels {
        for (value, plane) in px.iter_mut().zip(planes) {
            *value = (plane.samples()[i].round_ties_even() as i32).clamp(0, max);
        }
        if convert {
            // The arithmetic of OpenJPEG's color.c, so results match opj_decompress.
            let half = 1 << (bits - 1);
            let (y, cb, cr) = (px[0], (px[1] - half) as f32, (px[2] - half) as f32);
            px[0] = (y + (1.402 * f64::from(cr)) as i32).clamp(0, max);
            px[1] = (y - (0.344 * f64::from(cb) + 0.714 * f64::from(cr)) as i32).clamp(0, max);
            px[2] = (y + (1.772 * f64::from(cb)) as i32).clamp(0, max);
        }
        for &v in &px[..n] {
            if wide {
                out.data.extend_from_slice(&(v as u16).to_le_bytes());
            } else {
                out.data.push(v as u8);
            }
        }
    }

    out.width = width;
    out.height = height;
    out.components = n as u32;
    out.bits = bits;
    out.alpha = u32::from(n == 2 || (n == 4 && space != CMYK));
    if space == YCC {
        out.space = SRGB;
    }
    Ok(out)
}

/// Returns a buffer of `len` bytes for the file, or null when it cannot be allocated.
#[unsafe(no_mangle)]
pub extern "C" fn rj_input(len: usize) -> *mut u8 {
    let mut buffer = Vec::new();
    if buffer.try_reserve_exact(len).is_err() {
        return std::ptr::null_mut();
    }
    buffer.resize(len, 0u8);
    buffer.leak().as_mut_ptr()
}

/// `decode` 0 reads the headers only. Returns 14 words: status (0 ok), width, height, components, bits, signed, colour
/// space, alpha, resolutions, then pointer and byte length of the ICC profile, of the samples, and the error text's
/// pointer (its length is the status).
#[unsafe(no_mangle)]
pub extern "C" fn rj_run(file: *const u8, len: usize, decode: u32, reduce: u32, max_pixels: u32) -> *const u32 {
    // SAFETY: `file` and `len` are the buffer `rj_input` returned.
    let file = unsafe { std::slice::from_raw_parts(file, len) };
    let mut meta = [0u32; 14];
    match run(file, decode != 0, reduce, u64::from(max_pixels)) {
        Ok(out) => {
            meta = [
                0,
                out.width,
                out.height,
                out.components,
                out.bits,
                out.signed,
                out.space,
                out.alpha,
                out.resolutions,
                out.icc.as_ptr() as u32,
                out.icc.len() as u32,
                out.data.as_ptr() as u32,
                out.data.len() as u32,
                0,
            ];
            std::mem::forget(out);
        }
        Err(message) => {
            let message = message.leak();
            meta[0] = message.len() as u32;
            meta[13] = message.as_ptr() as u32;
        }
    }
    Box::leak(Box::new(meta)).as_ptr()
}
