#!/usr/bin/perl
# Lowers hayro-jpeg2000 0.6.0's peak memory (run by build.sh on the fetched crate; dies if a source line moved):
# scratch buffers are freed before the caller interleaves, a whole-image tile's inverse-DWT buffer becomes its plane
# instead of being copied, and channel reordering moves the planes instead of cloning them.
use strict;
use warnings;

my $dir = shift or die "usage: hayro-memory.pl <crate dir>\n";

sub replace {
  my ($file, $old, $new) = @_;
  open my $in, "<", "$dir/$file" or die "$file: $!";
  my $text = do { local $/; <$in> };
  my $at = index $text, $old;
  die "$file: anchor not found once: $old" if $at < 0 || index($text, $old, $at + 1) >= 0;
  substr($text, $at, length $old) = $new;
  open my $out, ">", "$dir/$file" or die "$file: $!";
  print $out $text;
  close $out or die "$file: $!";
}

replace "src/j2c/decode.rs", "SimdBuffer::zeros(sample_count),", "SimdBuffer::zeros(0),";

replace "src/j2c/decode.rs", <<'OLD', <<'NEW';
    // Assumes either all tiles or none use MCT.
OLD
    // NATA: nothing below needs these; freeing them lets the caller's output reuse the memory.
    ctx.storage = Default::default();
    ctx.tile_decode_context = Default::default();
    // NATA: planes are allocated on first use; one that no tile wrote is all zeros.
    let samples = header.size_data.image_width() as usize * header.size_data.image_height() as usize;
    for channel in &mut ctx.channel_data {
        if channel.container.truncated().is_empty() {
            channel.container = SimdBuffer::zeros(samples);
        }
    }

    // Assumes either all tiles or none use MCT.
NEW

replace "src/j2c/decode.rs", <<'OLD', <<'NEW';
    if scale_x == 1 && scale_y == 1 {
OLD
    // NATA: a tile that is the whole image hands over its buffer; otherwise the plane is made on first use.
    let width = header.size_data.image_width() as usize;
    let samples = width * header.size_data.image_height() as usize;
    if channel_data.container.truncated().is_empty() {
        if scale_x == 1
            && scale_y == 1
            && image_x_offset == 0
            && image_y_offset == 0
            && idwt_output.rect.x0 == 0
            && idwt_output.rect.y0 == 0
            && idwt_output.rect.width() as usize == width
            && idwt_output.coefficients.len() == samples
        {
            channel_data.container =
                SimdBuffer::new(core::mem::take(&mut tile_ctx.idwt_output.coefficients));
            return Ok(());
        }
        channel_data.container = SimdBuffer::zeros(samples);
    }

    if scale_x == 1 && scale_y == 1 {
NEW

replace "src/lib.rs", <<'OLD', <<'NEW';
            // TODO: Move the components instead of cloning them.
            let mut components = decoded_image
                .decoded_components
                .iter()
                .cloned()
OLD
            // NATA: moved, not cloned (a clone doubles every plane of an image with an alpha channel).
            let mut components = core::mem::take(decoded_image.decoded_components)
                .into_iter()
NEW
