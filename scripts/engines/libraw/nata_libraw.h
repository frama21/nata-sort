/*
 * What LibRaw 0.22.1 leaves undone for some cameras NATA opens. Included by libraw_wrapper.cpp.
 *  - Sigma .x3f: the sensor layers are decoded, but the camera's white balance, colour matrix and ISO gain in the
 *    file's CAMF section are never read, so the picture comes out dark and with a generic matrix. Its shading tables
 *    are not applied either, so brightness and colour drift towards the edges.
 *  - Kodak .dcr: the file states the raw value of 18 % grey, which LibRaw only reports.
 *  - 4-colour sensors (RGBE, CYGM): reduced to 3 with the camera's own matrix, as NATA takes 3 channels.
 *  - Non-square pixels and rotated SuperCCD: the output size is known before processing.
 */
#include <algorithm>
#include <cmath>
#include <cstring>
#include <string>
#include <vector>

#include "libraw/libraw.h"
#include "LibRawSource/internal/x3f_tools.h"

/*
 * EV the camera's JPEG is brighter than a Sigma file's own ISO gain explains. Calibrated: median best offset against
 * the embedded JPEG of eight CC0 raw.pixls.us files (SD14, SD15, SD1/DP1/DP2/DP3 Merrill, DP1, dp2 Quattro; from
 * -0.8 to +0.2 around the earlier 1.0), as NATA's per-maker baselines are.
 */
static const double SIGMA_JPEG_EV = 0.75;

class NataLibRaw : public LibRaw {
public:
	/* Opens the buffer, notes the full output size and takes over the colour data. */
	int openBuffer(const void* data, size_t size) {
		// half_size makes open_buffer() round odd sizes down, so the full size is read without it first.
		int half = imgdata.params.half_size;
		imgdata.params.half_size = 0;
		int ret = open_buffer(data, size);
		if (ret == LIBRAW_SUCCESS) {
			orientedSize(&fullWidth, &fullHeight);
			if (half) {
				imgdata.params.half_size = half;
				recycle();
				ret = open_buffer(data, size);
			}
		}
		imgdata.params.half_size = half;
		camf_ = nullptr;
		if (ret == LIBRAW_SUCCESS) readFileColor();
		return ret;
	}

	/* LibRaw::unpack(), then a Sigma file's black level where the table's is wrong, and its own shading. */
	int unpack() {
		int ret = LibRaw::unpack();
		if (ret == LIBRAW_SUCCESS && shield_[3] > 0) readShieldBlack();
		if (ret == LIBRAW_SUCCESS && camf_) correctShading();
		return ret;
	}

	/* Size of the oriented full-size output (non-square pixels and rotated SuperCCD included). */
	unsigned fullWidth = 0, fullHeight = 0;

private:
	void readFileColor() {
		mixColors_ = imgdata.idata.colors == 4 && imgdata.params.output_color == 0;
		if (mixColors_) {
			// After toThreeColors() the pixels are linear sRGB, so the matrix NATA applies must be the identity.
			memcpy(mix_, imgdata.color.rgb_cam, sizeof(mix_));
			for (int i = 0; i < 3; i++)
				for (int j = 0; j < 4; j++) imgdata.color.rgb_cam[i][j] = i == j;
			memset(imgdata.color.cam_xyz, 0, sizeof(imgdata.color.cam_xyz));
		}
		if (imgdata.idata.is_foveon && _x3f_data) readX3fColor();
		readGreyLevel();
	}

	/*
	 * A Kodak DCS states the raw value its meter means as 18 % grey (371 of 3700 or 4095; 2061 is 100 %), so the
	 * baseline exposure that puts it at 0.18 comes from the file. Files without the tag keep LibRaw's value.
	 */
	void readGreyLevel() {
		double grey = imgdata.makernotes.kodak.val018percent;
		double range = double(imgdata.color.maximum) - imgdata.color.black;
		if (strcmp(imgdata.idata.normalized_make, "Kodak") || imgdata.idata.dng_version || !(grey > 0 && range > grey)) return;
		imgdata.color.dng_levels.baseline_exposure = float(std::min(std::log2(0.18 * range / grey), 4.0));
	}

public:
	/* Mixes a processed 4-colour image down to 3 in linear light. Call right after dcraw_process(). */
	void toThreeColors() {
		if (!mixColors_) return;
		size_t pixels = (size_t)imgdata.sizes.width * imgdata.sizes.height;
		for (size_t p = 0; p < pixels; p++) {
			ushort* px = imgdata.image[p];
			float out[3];
			for (int i = 0; i < 3; i++)
				out[i] = mix_[i][0] * px[0] + mix_[i][1] * px[1] + mix_[i][2] * px[2] + mix_[i][3] * px[3];
			for (int i = 0; i < 3; i++) px[i] = (ushort)std::min(std::max(out[i], 0.f), 65535.f);
		}
		imgdata.idata.colors = 3;
		mixColors_ = false;
	}

	/* What dcraw_process() will produce, before it runs (see adjust_sizes_info_only()). */
	void orientedSize(unsigned* width, unsigned* height) {
		unsigned w = imgdata.sizes.width, h = imgdata.sizes.height;
		int fuji = libraw_internal_data.internal_output_params.fuji_width;
		double aspect = imgdata.sizes.pixel_aspect;
		if (fuji) {
			w = (ushort)(fuji / sqrt(0.5));
			h = (ushort)((h - fuji) / sqrt(0.5));
		} else if (aspect < 0.995) {
			h = (ushort)(h / aspect + 0.5);
		} else if (aspect > 1.005) {
			w = (ushort)(w * aspect + 0.5);
		}
		if (imgdata.sizes.flip & 4) std::swap(w, h);
		*width = w;
		*height = h;
	}

	double shield_[4] = {0, 0, 0, 0}; // CAMF DarkShieldTop: first column, first row, last column, last row

	/* The mean raw value of each layer in the shaded rows, as this file's black level. */
	void readShieldBlack() {
		auto raw = imgdata.rawdata.color3_image;
		int x0 = int(shield_[0]), y0 = int(shield_[1]), x1 = int(shield_[2]), y1 = int(shield_[3]);
		if (!raw || x0 < 0 || y0 < 0 || x1 < x0 || y1 < y0 || x1 >= imgdata.sizes.raw_width || y1 >= imgdata.sizes.raw_height)
			return;
		size_t stride = imgdata.sizes.raw_pitch / sizeof(raw[0]);
		double sum[3] = {0, 0, 0};
		for (int y = y0; y <= y1; y++)
			for (int x = x0; x <= x1; x++)
				for (int c = 0; c < 3; c++) sum[c] += raw[y * stride + x][c];
		double count = double(x1 - x0 + 1) * (y1 - y0 + 1);
		libraw_colordata_t& color = imgdata.rawdata.color; // what dcraw_process() restores its colour data from
		color.black = 0;
		for (int c = 0; c < 4; c++) color.cblack[c] = unsigned(sum[c == 3 ? 1 : c] / count + 0.5);
		color.cblack[4] = color.cblack[5] = 0;
		imgdata.color.black = 0;
		memcpy(imgdata.color.cblack, color.cblack, sizeof(color.cblack));
	}

	x3f_camf_t* camf_ = nullptr; // the open Sigma file's CAMF section, when its shading is to be applied

	/* A rectangle of raw pixels, inclusive. */
	struct Area {
		int x0, y0, x1, y1;
	};

	/* A CAMF rectangle (first column, first row, last column, last row) scaled from the kept image to the raw data. */
	bool camfArea(const char* name, Area& a) {
		double r[4], keep[4];
		if (!camfNumbers(camf_, name, r, 4)) return false;
		int width = imgdata.sizes.raw_width, height = imgdata.sizes.raw_height;
		if (!camfNumbers(camf_, "KeepImageArea", keep, 4) || !(keep[2] > keep[0] && keep[3] > keep[1])) {
			keep[0] = keep[1] = 0;
			keep[2] = width - 1;
			keep[3] = height - 1;
		}
		double sx = width / (keep[2] - keep[0] + 1), sy = height / (keep[3] - keep[1] + 1);
		double x0 = (r[0] - keep[0]) * sx, y0 = (r[1] - keep[1]) * sy;
		double x1 = (r[2] - keep[0] + 1) * sx - 1, y1 = (r[3] - keep[1] + 1) * sy - 1;
		if (!(x0 >= 0 && y0 >= 0 && x1 >= x0 && y1 >= y0 && x1 < width && y1 < height)) return false;
		a = {int(x0), int(y0), int(x1), int(y1)};
		return true;
	}

	/* One channel's shading table: gain = base + step × value, on a grid stretched over the active area. */
	struct Grid {
		camf_entry_t* table = nullptr;
		int rows = 0, cols = 0, stride = 0, offset = 0;
		double base = 0, step = 1;

		bool open(camf_entry_t* e, int channel) {
			if (!e || !e->matrix_decoded || e->matrix_dim < 2 || e->matrix_dim > 3) return false;
			unsigned r = e->matrix_dim_entry[0].size, c = e->matrix_dim_entry[1].size;
			unsigned n = e->matrix_dim == 3 ? e->matrix_dim_entry[2].size : 1;
			if (r < 2 || c < 2 || r > 1024 || c > 1024 || (n != 1 && n != 3) || e->matrix_elements < r * c * n) return false;
			table = e;
			rows = int(r);
			cols = int(c);
			stride = int(n);
			offset = n == 3 ? channel : 0;
			return true;
		}

		float at(int row, int col) const {
			size_t i = size_t(row * cols + col) * stride + offset;
			double v = table->matrix_decoded_type == M_FLOAT ? ((double*)table->matrix_decoded)[i]
			           : table->matrix_decoded_type == M_INT ? ((int32_t*)table->matrix_decoded)[i]
			                                                 : ((uint32_t*)table->matrix_decoded)[i];
			double gain = base + step * v;
			return gain > 0.25 && gain < 8 ? float(gain) : 1.f;
		}
	};

	/*
	 * The shading tables of this shot, one per channel. Merrill and Quattro state one set per aperture (interpolated
	 * in 1/N), older bodies one table per white balance mode.
	 * ponytail: the infinity-focus set only; interpolate towards the MOD set by ObjectDistance if close-ups show it.
	 */
	bool shadingGrids(Grid (&near)[3], Grid (&far)[3], double& farWeight) {
		static const char* channel[3] = {"R", "G", "B"};
		double stops[8], aperture;
		camf_entry_t* list = camfEntry(camf_, "SpatialGain_Fstop");
		unsigned count = list && list->matrix_elements < 8 ? list->matrix_elements : 0;
		farWeight = 0;
		if (count && camfNumbers(camf_, "SpatialGain_Fstop", stops, count) &&
		    camfNumbers(camf_, "CaptureAperture", &aperture, 1) && aperture > 0) {
			unsigned a = 0;
			while (a + 2 < count && aperture > stops[a + 1]) a++;
			unsigned b = a + 1 < count ? a + 1 : a;
			if (b != a) farWeight = std::min(std::max((1 / stops[a] - 1 / aperture) / (1 / stops[a] - 1 / stops[b]), 0.), 1.);
			auto open = [&](unsigned stop, Grid(&grid)[3]) {
				std::string props = "SpatialGainsProps_" + std::to_string(stop) + "_INF";
				for (int c = 0; c < 3; c++) {
					const char* table = camfForMode(camf_, props.c_str(), (std::string("GainsTable") + channel[c]).c_str());
					const char* base = camfForMode(camf_, props.c_str(), (std::string("MinGains") + channel[c]).c_str());
					const char* step = camfForMode(camf_, props.c_str(), (std::string("Delta") + channel[c]).c_str());
					if (!table || !base || !step || !grid[c].open(camfEntry(camf_, table), c)) return false;
					grid[c].base = atof(base);
					grid[c].step = atof(step);
				}
				return true;
			};
			return open(a, near) && open(b, far);
		}
		const char* name = camfForMode(camf_, "SpatialGainTables", imgdata.color.model2);
		camf_entry_t* table = camfEntry(camf_, name ? name : "SpatialGain");
		for (int c = 0; c < 3; c++) {
			if (!near[c].open(table, c)) return false;
			far[c] = near[c];
		}
		return true;
	}

	/* Evens out the lens and colour shading with the file's own tables, as the camera and x3f_tools do. */
	void correctShading() {
		auto raw = imgdata.rawdata.color3_image;
		if (!raw) return;
		size_t stride = imgdata.sizes.raw_pitch / sizeof(raw[0]);

		const libraw_colordata_t& color = imgdata.rawdata.color;
		double black[3];
		for (int c = 0; c < 3; c++) black[c] = color.black + color.cblack[c];

		Grid near[3], far[3];
		double farWeight;
		Area active;
		if (!camfArea("ActiveImageArea", active) || !shadingGrids(near, far, farWeight)) return;
		int width = imgdata.sizes.raw_width, height = imgdata.sizes.raw_height;
		for (int c = 0; c < 3; c++) {
			int rows = near[c].rows, cols = near[c].cols;
			if (far[c].rows != rows || far[c].cols != cols) return;
			std::vector<float> gains(size_t(rows) * cols), line(cols);
			for (int r = 0; r < rows; r++)
				for (int k = 0; k < cols; k++)
					gains[size_t(r) * cols + k] = float(near[c].at(r, k) * (1 - farWeight) + far[c].at(r, k) * farWeight);
			for (int y = 0; y < height; y++) {
				double gy = std::min(std::max(double(y - active.y0) / (active.y1 - active.y0 + 1), 0.), 1.) * (rows - 1);
				int r = std::min(int(gy), rows - 2);
				float fy = float(gy - r);
				for (int k = 0; k < cols; k++)
					line[k] = gains[size_t(r) * cols + k] * (1 - fy) + gains[size_t(r + 1) * cols + k] * fy;
				double perPixel = double(cols - 1) / (active.x1 - active.x0 + 1);
				for (int x = 0; x < width; x++) {
					float gx = float(std::min(std::max((x - active.x0) * perPixel, 0.), double(cols - 1)));
					int k = std::min(int(gx), cols - 2);
					float gain = line[k] + (line[k + 1] - line[k]) * (gx - k);
					ushort& v = raw[y * stride + x][c];
					float out = float(black[c]) + (float(v) - float(black[c])) * gain;
					v = ushort(std::min(std::max(out, 0.f), 32767.f) + 0.5f);
				}
			}
		}
	}

	bool mixColors_ = false;
	float mix_[3][4];

	static camf_entry_t* camfEntry(x3f_camf_t* camf, const char* name) {
		for (uint32_t i = 0; i < camf->entry_table.size; i++) {
			camf_entry_t* e = &camf->entry_table.element[i];
			if (!strcmp(e->name_address, name)) return e;
		}
		return nullptr;
	}

	/* The first n numbers of a CAMF matrix entry; false when it is absent or shorter. */
	static bool camfNumbers(x3f_camf_t* camf, const char* name, double* out, unsigned n) {
		camf_entry_t* e = name ? camfEntry(camf, name) : nullptr;
		if (!e || !e->matrix_decoded || e->matrix_elements < n) return false;
		for (unsigned i = 0; i < n; i++) {
			if (e->matrix_decoded_type == M_FLOAT) out[i] = ((double*)e->matrix_decoded)[i];
			else if (e->matrix_decoded_type == M_INT) out[i] = ((int32_t*)e->matrix_decoded)[i];
			else out[i] = ((uint32_t*)e->matrix_decoded)[i];
			if (!std::isfinite(out[i])) return false;
		}
		return true;
	}

	/* The entry a white balance mode points to in a CAMF property list ("Auto" when the mode is not in it). */
	static const char* camfForMode(x3f_camf_t* camf, const char* list, const char* mode) {
		camf_entry_t* e = camfEntry(camf, list);
		if (!e) e = camfEntry(camf, (std::string("DP1_") + list).c_str());
		if (!e) return nullptr;
		const char* fallback = nullptr;
		for (uint32_t i = 0; i < e->property_num; i++) {
			if (!strcmp(e->property_name[i], mode)) return (const char*)e->property_value[i];
			if (!strcmp(e->property_name[i], "Auto")) fallback = (const char*)e->property_value[i];
		}
		return fallback;
	}

	static double det3(const double* m) {
		return m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]);
	}

	/*
	 * Older bodies (SD14) state no gains: they give camera-to-XYZ per illuminant and a correction per mode. As in
	 * x3f_tools, the gains are what turns the raw value of D65 white neutral, and the matrix is scaled to match.
	 */
	static bool fromIlluminant(x3f_camf_t* camf, const char* mode, double* gain, double* matrix) {
		double toXyz[9], fix[9], both[9], m[9];
		if (!camfNumbers(camf, camfForMode(camf, "WhiteBalanceIlluminants", mode), toXyz, 9) ||
		    !camfNumbers(camf, camfForMode(camf, "WhiteBalanceCorrections", mode), fix, 9))
			return false;
		static const double xyzToSrgb[9] = {3.2406, -1.5372, -0.4986, -0.9689, 1.8758, 0.0415, 0.0557, -0.2040, 1.0570};
		auto multiply = [](const double* a, const double* b, double* out) {
			for (int i = 0; i < 3; i++)
				for (int j = 0; j < 3; j++) out[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
		};
		multiply(fix, toXyz, both);
		multiply(xyzToSrgb, both, m);
		double det = det3(m);
		if (!std::isfinite(det) || std::fabs(det) < 1e-9) return false;
		for (int j = 0; j < 3; j++) {
			// Cramer's rule for the raw value that the matrix maps to white.
			double white[9];
			for (int i = 0; i < 9; i++) white[i] = i % 3 == j ? 1 : m[i];
			double neutral = det3(white) / det;
			if (!(neutral > 0)) return false;
			gain[j] = 1 / neutral;
			for (int i = 0; i < 3; i++) matrix[i * 3 + j] = m[i * 3 + j] * neutral;
		}
		return true;
	}

	/* CIE XYZ (Y = 1) of a chromaticity. */
	static void whiteOfXy(double x, double y, double* white) {
		white[0] = x / y;
		white[1] = 1;
		white[2] = (1 - x - y) / y;
	}

	/*
	 * The white the camera took the light to be, from what the file states: a Quattro's auto white balance
	 * temperature, a Merrill's chromaticity, else (older bodies) the camera-to-XYZ matrix applied to the raw neutral.
	 */
	static bool asShotWhite(x3f_camf_t* camf, const char* mode, const double* gain, double* white) {
		double value[9];
		// Which gains the mode resolved to (LibRaw leaves the mode of a Quattro empty, which means Auto).
		const char* gains = camfForMode(camf, "WhiteBalanceGains", mode);
		if (!gains) gains = "";
		const char* entry = !strcmp(gains, "AutoWBGain")      ? "AWBColorTempValue"
		                    : !strcmp(gains, "AutoLSPWBGain") ? "AWBLSPColorTempValue"
		                    : !strcmp(mode, "ColorTemp")      ? "ColorTempValue"
		                                                      : nullptr;
		if (camfNumbers(camf, entry, value, 1) && value[0] >= 2000 && value[0] <= 25000) {
			// The Planckian locus (Kim et al.), which the reader's McCamy formula turns back into this temperature.
			double t = value[0], u = 1000 / t;
			double x = t < 4000 ? ((-0.2661239 * u - 0.234358) * u + 0.8776956) * u + 0.17991
			                    : ((-3.0258469 * u + 2.1070379) * u + 0.2226347) * u + 0.24039;
			double y = t < 2222   ? ((-1.1063814 * x - 1.3481102) * x + 2.18555832) * x - 0.20219683
			           : t < 4000 ? ((-0.9549476 * x - 1.37418593) * x + 2.09137015) * x - 0.16748867
			                      : ((3.081758 * x - 5.8733867) * x + 3.75112997) * x - 0.37001483;
			whiteOfXy(x, y, white);
			return true;
		}
		if (camfNumbers(camf, "WBXYValue", value, 2) && value[0] > 0.2 && value[0] < 0.6 && value[1] > 0.2 && value[1] < 0.6) {
			whiteOfXy(value[0], value[1], white);
			return true;
		}
		if (!camfNumbers(camf, camfForMode(camf, "WhiteBalanceIlluminants", mode), value, 9)) return false;
		for (int i = 0; i < 3; i++)
			white[i] = value[i * 3] / gain[0] + value[i * 3 + 1] / gain[1] + value[i * 3 + 2] / gain[2];
		return white[0] > 0 && white[1] > 0 && white[2] > 0;
	}

	/* As x3f_tools does: gains = white balance × temperature, exposure = capture ISO over the sensor's own ISO. */
	void readX3fColor() {
		x3f_t* x3f = (x3f_t*)_x3f_data;
		x3f_directory_entry_t* entry = x3f_get_camf(x3f);
		if (!entry) return;
		x3f_camf_t* camf = &entry->header.data_subsection.camf;
		try {
			if (!camf->entry_table.size && x3f_load_data(x3f, entry) != X3F_OK) return;
		} catch (...) {
			return; // a damaged CAMF leaves LibRaw's own colour data
		}
		// Format 4 is the Quattro's: x3f_tools finds that its shading tables make the colour worse.
		if (x3f->header.version < 0x00040000) camf_ = camf;
		const char* mode = imgdata.color.model2;
		double gain[3], temperature[3] = {1, 1, 1}, matrix[9];
		if ((camfNumbers(camf, camfForMode(camf, "WhiteBalanceGains", mode), gain, 3) &&
		     camfNumbers(camf, camfForMode(camf, "WhiteBalanceColorCorrections", mode), matrix, 9)) ||
		    fromIlluminant(camf, mode, gain, matrix)) {
			camfNumbers(camf, "TempGainFact", temperature, 3);
			for (int i = 0; i < 3; i++) imgdata.color.cam_mul[i] = float(gain[i] * temperature[i]);
			imgdata.color.cam_mul[3] = imgdata.color.cam_mul[1];
			for (int i = 0; i < 3; i++)
				for (int j = 0; j < 4; j++) imgdata.color.rgb_cam[i][j] = j < 3 ? float(matrix[i * 3 + j]) : 0;
			// LibRaw's generic XYZ matrix does not fit these multipliers. NATA reads cam_xyz only for the as-shot
			// temperature, so it becomes the diagonal that maps the file's own white to the neutral raw value; without a
			// stated white it stays zero and NATA shows daylight, not a wrong Kelvin.
			memset(imgdata.color.cam_xyz, 0, sizeof(imgdata.color.cam_xyz));
			double white[3];
			if (asShotWhite(camf, mode, gain, white))
				for (int i = 0; i < 3; i++)
					imgdata.color.cam_xyz[i][i] = float(imgdata.color.cam_mul[1] / imgdata.color.cam_mul[i] / white[i]);
		}
		/* LibRaw's table gives the SD14 a white level (14000) four times what its raw data reaches, two stops
		   too dark: where the file states a saturation level under half of LibRaw's, the file wins. */
		double saturation[3];
		if (camfNumbers(camf, "RawSaturationLevel", saturation, 3)) {
			double lowest = std::min(saturation[0], std::min(saturation[1], saturation[2]));
			if (lowest > 0 && lowest < imgdata.color.maximum / 2) {
				imgdata.color.maximum = unsigned(lowest);
				// Its black level (15) is as far off: the shaded rows of the sensor give the real one after unpack().
				if (!camfNumbers(camf, "DarkShieldTop", shield_, 4)) shield_[3] = 0;
			}
		}
		double capture, sensor, adjust[3] = {1, 1, 1};
		camfNumbers(camf, "SensorAdjustmentGainFact", adjust, 3);
		if (camfNumbers(camf, "CaptureISO", &capture, 1) && camfNumbers(camf, "SensorISO", &sensor, 1) && capture > 0 &&
		    sensor > 0 && adjust[1] > 0) {
			// Carried as the file's baseline exposure, which keeps the highlights NATA's editor can recover.
			double ev = std::log2(capture / sensor * adjust[1]) + SIGMA_JPEG_EV;
			imgdata.color.dng_levels.baseline_exposure = float(std::min(std::max(ev, -4.0), 4.0));
		}
	}
};
