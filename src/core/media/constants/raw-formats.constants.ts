import type { FileFormatConfig } from "../types/index.ts"

/** The RAW families, by camera maker. None is previewable: the platform's decoder makes the picture. */
export const RAW_FORMATS: Record<string, FileFormatConfig> = {
  canonRaw: {
    extensions: [".cr2", ".cr3", ".crw"],
    label: "Canon RAW",
    category: "raw",
    previewable: false
  },
  nikonRaw: {
    extensions: [".nef", ".nrw"],
    label: "Nikon RAW",
    category: "raw",
    previewable: false
  },
  sonyRaw: {
    extensions: [".arw", ".arq", ".srf", ".sr2"],
    label: "Sony RAW",
    category: "raw",
    previewable: false
  },
  fujiRaw: {
    extensions: [".raf"],
    label: "Fuji RAW",
    category: "raw",
    previewable: false
  },
  panasonicRaw: {
    extensions: [".rw2", ".raw"],
    label: "Panasonic RAW",
    category: "raw",
    previewable: false
  },
  olympusRaw: {
    extensions: [".orf", ".ori"],
    label: "Olympus RAW",
    category: "raw",
    previewable: false
  },
  pentaxRaw: {
    extensions: [".pef", ".ptx"],
    label: "Pentax RAW",
    category: "raw",
    previewable: false
  },
  leicaRaw: {
    extensions: [".dng", ".rwl"],
    label: "Leica/DNG RAW",
    category: "raw",
    previewable: false
  },
  hasselbladRaw: {
    extensions: [".3fr", ".fff"],
    label: "Hasselblad RAW",
    category: "raw",
    previewable: false
  },
  sigmaRaw: {
    extensions: [".x3f"],
    label: "Sigma RAW",
    category: "raw",
    previewable: false
  },
  samsungRaw: {
    extensions: [".srw"],
    label: "Samsung RAW",
    category: "raw",
    previewable: false
  },
  phaseOneRaw: {
    extensions: [".iiq"],
    label: "Phase One RAW",
    category: "raw",
    previewable: false
  },
  leafRaw: {
    extensions: [".mos"],
    label: "Leaf RAW",
    category: "raw",
    previewable: false
  },
  mamiyaRaw: {
    extensions: [".mef"],
    label: "Mamiya RAW",
    category: "raw",
    previewable: false
  },
  minoltaRaw: {
    extensions: [".mrw", ".mdc"],
    label: "Minolta RAW",
    category: "raw",
    previewable: false
  },
  epsonRaw: {
    extensions: [".erf"],
    label: "Epson RAW",
    category: "raw",
    previewable: false
  },
  kodakRaw: {
    extensions: [".dcr", ".kdc"],
    label: "Kodak RAW",
    category: "raw",
    previewable: false
  },
  sinarRaw: {
    extensions: [".sti"],
    label: "Sinar RAW",
    category: "raw",
    previewable: false
  },
  goproRaw: {
    // LibRaw has no VC-5 decoder: the platform expands the file first (app/platform/dng-expand.ts).
    extensions: [".gpr"],
    label: "GoPro RAW",
    category: "raw",
    previewable: false
  }
}
