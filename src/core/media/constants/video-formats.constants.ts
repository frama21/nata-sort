import type { FileFormatConfig } from "../types/index.ts"

// video assets. Sorting works for all of them; whether one plays is up to the browser (Chrome has no demuxer for
// AVI, WMV, FLV, MPEG, transport streams or MXF), and the viewer says so when it does not.
export const VIDEO_FORMATS: Record<string, FileFormatConfig> = {
  mp4: {
    extensions: [".mp4", ".m4v"],
    mimeTypes: ["video/mp4", "video/x-m4v"],
    label: "MP4",
    category: "video",
    previewable: true
  },
  webm: {
    extensions: [".webm"],
    mimeTypes: ["video/webm"],
    label: "WebM",
    category: "video",
    previewable: true
  },
  ogg: {
    extensions: [".ogv"],
    mimeTypes: ["video/ogg"],
    label: "Ogg Video",
    category: "video",
    previewable: true
  },
  mov: {
    extensions: [".mov", ".qt"],
    mimeTypes: ["video/quicktime"],
    label: "QuickTime",
    category: "video",
    previewable: true
  },
  avi: {
    extensions: [".avi"],
    mimeTypes: ["video/x-msvideo"],
    label: "AVI",
    category: "video",
    previewable: true
  },
  wmv: {
    extensions: [".wmv"],
    mimeTypes: ["video/x-ms-wmv"],
    label: "WMV",
    category: "video",
    previewable: true
  },
  mkv: {
    extensions: [".mkv"],
    mimeTypes: ["video/x-matroska"],
    label: "Matroska",
    category: "video",
    previewable: true
  },
  flv: {
    extensions: [".flv"],
    mimeTypes: ["video/x-flv"],
    label: "Flash Video",
    category: "video",
    previewable: true
  },
  mpeg: {
    extensions: [".mpeg", ".mpg", ".mpe", ".vob"],
    mimeTypes: ["video/mpeg"],
    label: "MPEG",
    category: "video",
    previewable: true
  },
  ts: {
    extensions: [".ts", ".mts", ".m2ts"],
    mimeTypes: ["video/mp2t"],
    label: "MPEG Transport Stream",
    category: "video",
    previewable: true
  },
  "3gp": {
    extensions: [".3gp", ".3g2"],
    mimeTypes: ["video/3gpp", "video/3gpp2"],
    label: "3GP",
    category: "video",
    previewable: true
  },
  mxf: {
    extensions: [".mxf"],
    mimeTypes: ["application/mxf"],
    label: "MXF",
    category: "video",
    previewable: true
  },
  actionCam: {
    // MP4 files under the camera maker's own extension (GoPro, Insta360).
    extensions: [".360", ".insv", ".lrv"],
    mimeTypes: ["video/mp4"],
    label: "Action camera",
    category: "video",
    previewable: true
  }
}
