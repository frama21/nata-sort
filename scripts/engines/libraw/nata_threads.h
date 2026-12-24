/*
 * Multi-threaded versions of the LibRaw 0.22.1 steps that dominate a decode (Emscripten ships no OpenMP, so LibRaw's
 * own pragmas do nothing). Every loop body does the same arithmetic as LibRaw's, so the pixels are bit-identical.
 * The loops adapted from LibRaw and dcraw below are under LibRaw's licence (LGPL-2.1 or CDDL-1.0).
 * Include after nata_libraw.h.
 */
#include <atomic>
#include <climits>
#include <condition_variable>
#include <cstdlib>
#include <cstring>
#include <memory>
#include <mutex>
#include <pthread.h>
#include <vector>

#include <emscripten/em_js.h>
#include <emscripten/val.h>

/*
 * Starts up to n idle Web Workers for pthread_create() to use and resolves to how many loaded. A thread created from
 * a worker that is busy in C++ only starts if its Web Worker is already loaded. Never rejects, never hangs.
 */
EM_JS(emscripten::EM_VAL, nata_load_workers, (int n), {
	const load = () => new Promise((done) => {
		let worker;
		const finish = (ok) => {
			clearTimeout(timer);
			if (!ok && worker) {
				const at = PThread.unusedWorkers.indexOf(worker);
				if (at >= 0) PThread.unusedWorkers.splice(at, 1);
				worker.terminate();
			}
			done(ok);
		};
		const timer = setTimeout(() => finish(false), 5000);
		try {
			PThread.allocateUnusedWorker();
			worker = PThread.unusedWorkers[PThread.unusedWorkers.length - 1];
			PThread.loadWasmModuleToWorker(worker).then(() => finish(true));
			worker.onerror = (event) => { event.preventDefault(); finish(false); };
		} catch (error) {
			finish(false);
		}
	});
	return Emval.toHandle(Promise.all(Array.from({ length: n }, load)).then((all) => all.filter(Boolean).length));
});
EM_JS_DEPS(nata_threads, "$Emval,$PThread");

namespace nata {

/*
 * A small persistent pool. The calling thread takes items like every helper, so a helper that never starts only costs
 * speed: nothing waits for it.
 */
class Pool {
public:
	static const int MAX_THREADS = 4;

	static Pool& get() {
		static Pool* pool = new Pool(); // never destroyed: the Web Workers die with the decoder's worker
		return *pool;
	}

	/* Threads a parallel loop may use, the caller included. 1 runs everything inline. */
	int limit = MAX_THREADS;
	int size() const { return std::min(limit, helpers_ + 1); }

	/* Creates one helper per loaded Web Worker (call only after nata_load_workers() resolved). */
	void addHelpers(int count) {
		for (int i = 0; i < count; i++) {
			pthread_t thread;
			Helper* helper = new Helper{this, helpers_ + 1};
			if (pthread_create(&thread, nullptr, &Pool::run, helper) != 0) {
				delete helper;
				break;
			}
			pthread_detach(thread);
			helpers_++;
		}
	}

	/* Calls fn(item, slot) for every item in [0, items); slot < size() names the thread, for scratch buffers. */
	template <class F> void forEach(int items, const F& fn) {
		if (size() == 1 || items < 2) {
			for (int i = 0; i < items; i++) fn(i, 0);
			return;
		}
		auto job = std::make_shared<Job>();
		job->items = items;
		job->slots = size();
		job->context = &fn;
		job->call = [](const void* context, int item, int slot) { (*static_cast<const F*>(context))(item, slot); };
		{
			std::lock_guard<std::mutex> lock(mutex_);
			job_ = job;
			generation_++;
		}
		wake_.notify_all();
		work(*job, 0);
		{
			std::unique_lock<std::mutex> lock(mutex_);
			done_.wait(lock, [&] { return job->finished == items; });
			job_.reset();
		}
		if (job->error) throw static_cast<LibRaw_exceptions>(job->error.load());
	}

	/* fn(first, last) over [begin, end) in chunks whose length is a multiple of align. */
	template <class F> void forRange(int begin, int end, int align, const F& fn) {
		int count = end - begin;
		if (count <= 0) return;
		int chunk = (std::max(count / (size() * 4), 1) + align - 1) / align * align;
		forEach((count + chunk - 1) / chunk, [&](int i, int) { fn(begin + i * chunk, std::min(begin + (i + 1) * chunk, end)); });
	}

private:
	struct Job {
		int items = 0, slots = 1, finished = 0;
		std::atomic<int> next{0}, error{0};
		const void* context = nullptr;
		void (*call)(const void*, int, int) = nullptr;
	};
	struct Helper {
		Pool* pool;
		int slot;
	};

	void work(Job& job, int slot) {
		int ran = 0;
		for (int item; (item = job.next++) < job.items; ran++) {
			try {
				job.call(job.context, item, slot);
			} catch (const LibRaw_exceptions& e) {
				job.error = e;
			} catch (...) {
				job.error = LIBRAW_EXCEPTION_ALLOC;
			}
		}
		if (!ran) return;
		std::lock_guard<std::mutex> lock(mutex_);
		if ((job.finished += ran) == job.items) done_.notify_all();
	}

	static void* run(void* arg) {
		Helper helper = *static_cast<Helper*>(arg);
		delete static_cast<Helper*>(arg);
		Pool& pool = *helper.pool;
		unsigned seen = 0;
		for (;;) {
			std::shared_ptr<Job> job;
			{
				std::unique_lock<std::mutex> lock(pool.mutex_);
				pool.wake_.wait(lock, [&] { return pool.generation_ != seen; });
				seen = pool.generation_;
				job = pool.job_;
			}
			if (job && helper.slot < job->slots) pool.work(*job, helper.slot);
		}
		return nullptr;
	}

	std::mutex mutex_;
	std::condition_variable wake_, done_;
	std::shared_ptr<Job> job_;
	unsigned generation_ = 0;
	int helpers_ = 0;
};

} // namespace nata

/* For LibRaw's own loops, patched by build.sh (the three planes of a Sigma TRUE file). */
extern "C" void nata_parallel(int items, void (*fn)(void*, int), void* data) {
	nata::Pool::get().forEach(items, [&](int item, int) { fn(data, item); });
}

/* NataLibRaw with the slow loops spread over the pool. */
class ThreadedLibRaw : public NataLibRaw {
public:
	ThreadedLibRaw() { callbacks.pre_interpolate_cb = &ThreadedLibRaw::chooseDemosaic; }

protected:
	void copy_bayer(unsigned short cblack[4], unsigned short* dmaxp) override {
		int maxHeight = std::min(int(imgdata.sizes.height), int(imgdata.sizes.raw_height) - int(imgdata.sizes.top_margin));
		int shrink = libraw_internal_data.internal_output_params.shrink;
		std::mutex mutex;
		// Chunks of even length: at half size two raw rows share an output row.
		nata::Pool::get().forRange(0, maxHeight, 2, [&](int first, int last) {
			auto& S = imgdata.sizes;
			unsigned short ldmax = 0;
			for (int row = first; row < last; row++)
				for (int col = 0; col < S.width && col + S.left_margin < S.raw_width; col++) {
					unsigned short val =
						imgdata.rawdata.raw_image[(row + S.top_margin) * S.raw_pitch / 2 + (col + S.left_margin)];
					int cc = fcol(row, col);
					if (val > cblack[cc]) {
						val -= cblack[cc];
						if (val > ldmax) ldmax = val;
					} else
						val = 0;
					imgdata.image[(row >> shrink) * S.iwidth + (col >> shrink)][cc] = val;
				}
			std::lock_guard<std::mutex> lock(mutex);
			if (*dmaxp < ldmax) *dmaxp = ldmax;
		});
	}

	void scale_colors_loop(float scale_mul[4]) override {
		const unsigned* cblack = imgdata.color.cblack;
		int width = imgdata.sizes.iwidth;
		bool pattern = cblack[4] && cblack[5];
		bool flat = !pattern && (cblack[0] || cblack[1] || cblack[2] || cblack[3]);
		nata::Pool::get().forRange(0, imgdata.sizes.iheight, 1, [&](int first, int last) {
			for (unsigned i = unsigned(first) * width, end = unsigned(last) * width; i < end; i++)
				for (unsigned c = 0; c < 4; c++) {
					int val = imgdata.image[i][c];
					if (pattern) {
						if (!val) continue;
						val -= cblack[6 + i / width % cblack[4] * cblack[5] + i % width % cblack[5]];
						val -= cblack[c];
					} else if (flat) {
						if (!val) continue;
						val -= cblack[c];
					}
					val = int(val * scale_mul[c]);
					imgdata.image[i][c] = LIM(val, 0, 65535);
				}
		});
	}

	void convert_to_rgb_loop(float out_cam[3][4]) override {
		int(*histogram)[LIBRAW_HISTOGRAM_SIZE] = libraw_internal_data.output_data.histogram;
		int colors = imgdata.idata.colors, width = imgdata.sizes.width;
		bool raw = libraw_internal_data.internal_output_params.raw_color;
		memset(histogram, 0, sizeof(int) * LIBRAW_HISTOGRAM_SIZE * 4);
		if (!raw && colors != 3 && colors != 4) return;
		nata::Pool& pool = nata::Pool::get();
		std::vector<int> local(size_t(pool.size()) * 4 * LIBRAW_HISTOGRAM_SIZE);
		int rows = imgdata.sizes.height, chunk = std::max(rows / (pool.size() * 4), 1);
		pool.forEach((rows + chunk - 1) / chunk, [&](int item, int slot) {
			int* count = &local[size_t(slot) * 4 * LIBRAW_HISTOGRAM_SIZE];
			ushort* img = imgdata.image[size_t(item) * chunk * width];
			ushort* end = imgdata.image[size_t(std::min((item + 1) * chunk, rows)) * width];
			if (raw)
				for (; img < end; img += 4)
					for (int c = 0; c < colors; c++) count[c * LIBRAW_HISTOGRAM_SIZE + (img[c] >> 3)]++;
			else if (colors == 3)
				for (; img < end; img += 4) convertPixel<3>(img, out_cam, count);
			else
				for (; img < end; img += 4) convertPixel<4>(img, out_cam, count);
		});
		for (size_t i = 0; i < local.size(); i++) (&histogram[0][0])[i % (4 * LIBRAW_HISTOGRAM_SIZE)] += local[i];
	}

	void lin_interpolate_loop(int* code, int size) override {
		int width = imgdata.sizes.width, colors = imgdata.idata.colors;
		ushort(*image)[4] = imgdata.image;
		// Each pixel reads only the neighbours' own colour, which no row writes.
		nata::Pool::get().forRange(1, imgdata.sizes.height - 1, 1, [&](int first, int last) {
			for (int row = first; row < last; row++)
				for (int col = 1; col < width - 1; col++) {
					int sum[4] = {0, 0, 0, 0};
					ushort* pix = image[row * width + col];
					int* ip = code + ((((row % size) * 16) + (col % size)) * 32);
					for (int i = *ip++; i--; ip += 3) sum[ip[2]] += pix[ip[0]] << ip[1];
					for (int i = colors; --i; ip += 2) pix[ip[0]] = sum[ip[0]] * ip[1] >> 8;
				}
		});
	}

private:
	static int LIM(int x, int low, int high) { return x < low ? low : x > high ? high : x; }

	template <int COLORS> static void convertPixel(ushort* img, float out_cam[3][4], int* count) {
		float out[3];
		for (int i = 0; i < 3; i++) {
			out[i] = COLORS == 3 ? out_cam[i][0] * img[0] + out_cam[i][1] * img[1] + out_cam[i][2] * img[2]
			                     : out_cam[i][0] * img[0] + out_cam[i][1] * img[1] + out_cam[i][2] * img[2] +
			                           out_cam[i][3] * img[3];
		}
		for (int c = 0; c < 3; c++) img[c] = LIM((int)out[c], 0, 65535);
		for (int c = 0; c < COLORS; c++) count[c * LIBRAW_HISTOGRAM_SIZE + (img[c] >> 3)]++;
	}

	/* The demosaic dcraw_process() is about to pick, when it is one of the two that run threaded here. */
	static void chooseDemosaic(void* context) {
		ThreadedLibRaw* self = static_cast<ThreadedLibRaw*>(static_cast<LibRaw*>(context));
		self->callbacks.interpolate_bayer_cb = nullptr;
		unsigned filters = self->imgdata.idata.filters;
		if (filters <= 1000) return;
		int colors = self->imgdata.idata.colors, realColors = colors, badBayer = 0;
		for (int r = 0; r < 4; r++)
			for (int c = 0; c < 8; c++) {
				realColors = std::max(self->COLOR(r, c) + 1, realColors);
				badBayer += self->FC(r, c) == self->FC(r + 1, c);
				badBayer += self->FC(r, c) == self->FC(r, c + 1);
			}
		int quality = 2 + !self->libraw_internal_data.internal_output_params.fuji_width;
		if (self->imgdata.params.user_qual >= 0) quality = self->imgdata.params.user_qual;
		if (quality == 0) return;
		if (quality == 1 || colors > 3 || realColors > 3 || badBayer)
			self->callbacks.interpolate_bayer_cb = [](void* c) { static_cast<ThreadedLibRaw*>(static_cast<LibRaw*>(c))->vng(); };
		else if (quality == 3)
			self->callbacks.interpolate_bayer_cb = [](void* c) { static_cast<ThreadedLibRaw*>(static_cast<LibRaw*>(c))->ahd(); };
	}

	/* ahd_interpolate(), one tile per work item. Tiles write disjoint pixels and read only the sensor's own values. */
	void ahd() {
		cielab(0, 0);
		border_interpolate(5);
		std::vector<std::pair<int, int>> tiles;
		for (int top = 2; top < imgdata.sizes.height - 5; top += LIBRAW_AHD_TILE - 6)
			for (int left = 2; left < imgdata.sizes.width - 5; left += LIBRAW_AHD_TILE - 6) tiles.push_back({top, left});
		nata::Pool& pool = nata::Pool::get();
		std::vector<char*> buffers(pool.size());
		const size_t area = LIBRAW_AHD_TILE * LIBRAW_AHD_TILE;
		for (char*& buffer : buffers)
			if (!(buffer = (char*)calloc(26, area))) {
				for (char* b : buffers) free(b);
				throw LIBRAW_EXCEPTION_ALLOC;
			}
		pool.forEach(tiles.size(), [&](int item, int slot) {
			char* buffer = buffers[slot];
			auto rgb = (ushort(*)[LIBRAW_AHD_TILE][LIBRAW_AHD_TILE][3])buffer;
			auto lab = (short(*)[LIBRAW_AHD_TILE][LIBRAW_AHD_TILE][3])(buffer + 12 * area);
			auto homo = (char(*)[LIBRAW_AHD_TILE][2])(buffer + 24 * area);
			int top = tiles[item].first, left = tiles[item].second;
			ahd_interpolate_green_h_and_v(top, left, rgb);
			ahd_interpolate_r_and_b_and_convert_to_cielab(top, left, rgb, lab);
			ahd_interpolate_build_homogeneity_map(top, left, lab, homo);
			ahd_interpolate_combine_homogeneous_pixels(top, left, rgb, homo);
		});
		for (char* b : buffers) free(b);
	}

	/*
	 * vng_interpolate() (Chang, Cheung and Pang's Variable Number of Gradients, as in dcraw) for Bayer and CYGM
	 * patterns, in bands of rows. A row is written back two rows late, as in dcraw; a band also holds back its first and
	 * last two rows, which its neighbours read, until every band is done.
	 */
	void vng() {
		static const signed char terms[] = {
			-2, -2, +0,   -1, 0,  0x01, -2, -2, +0,   +0, 1,  0x01, -2, -1, -1,
			+0, 0,  0x01, -2, -1, +0,   -1, 0,  0x02, -2, -1, +0,   +0, 0,  0x03,
			-2, -1, +0,   +1, 1,  0x01, -2, +0, +0,   -1, 0,  0x06, -2, +0, +0,
			+0, 1,  0x02, -2, +0, +0,   +1, 0,  0x03, -2, +1, -1,   +0, 0,  0x04,
			-2, +1, +0,   -1, 1,  0x04, -2, +1, +0,   +0, 0,  0x06, -2, +1, +0,
			+1, 0,  0x02, -2, +2, +0,   +0, 1,  0x04, -2, +2, +0,   +1, 0,  0x04,
			-1, -2, -1,   +0, 0,  -128, -1, -2, +0,   -1, 0,  0x01, -1, -2, +1,
			-1, 0,  0x01, -1, -2, +1,   +0, 1,  0x01, -1, -1, -1,   +1, 0,  -120,
			-1, -1, +1,   -2, 0,  0x40, -1, -1, +1,   -1, 0,  0x22, -1, -1, +1,
			+0, 0,  0x33, -1, -1, +1,   +1, 1,  0x11, -1, +0, -1,   +2, 0,  0x08,
			-1, +0, +0,   -1, 0,  0x44, -1, +0, +0,   +1, 0,  0x11, -1, +0, +1,
			-2, 1,  0x40, -1, +0, +1,   -1, 0,  0x66, -1, +0, +1,   +0, 1,  0x22,
			-1, +0, +1,   +1, 0,  0x33, -1, +0, +1,   +2, 1,  0x10, -1, +1, +1,
			-1, 1,  0x44, -1, +1, +1,   +0, 0,  0x66, -1, +1, +1,   +1, 0,  0x22,
			-1, +1, +1,   +2, 0,  0x10, -1, +2, +0,   +1, 0,  0x04, -1, +2, +1,
			+0, 1,  0x04, -1, +2, +1,   +1, 0,  0x04, +0, -2, +0,   +0, 1,  -128,
			+0, -1, +0,   +1, 1,  -120, +0, -1, +1,   -2, 0,  0x40, +0, -1, +1,
			+0, 0,  0x11, +0, -1, +2,   -2, 0,  0x40, +0, -1, +2,   -1, 0,  0x20,
			+0, -1, +2,   +0, 0,  0x30, +0, -1, +2,   +1, 1,  0x10, +0, +0, +0,
			+2, 1,  0x08, +0, +0, +2,   -2, 1,  0x40, +0, +0, +2,   -1, 0,  0x60,
			+0, +0, +2,   +0, 1,  0x20, +0, +0, +2,   +1, 0,  0x30, +0, +0, +2,
			+2, 1,  0x10, +0, +1, +1,   +0, 0,  0x44, +0, +1, +1,   +2, 0,  0x10,
			+0, +1, +2,   -1, 1,  0x40, +0, +1, +2,   +0, 0,  0x60, +0, +1, +2,
			+1, 0,  0x20, +0, +1, +2,   +2, 0,  0x10, +1, -2, +1,   +0, 0,  -128,
			+1, -1, +1,   +1, 0,  -120, +1, +0, +1,   +2, 0,  0x08, +1, +0, +2,
			-1, 0,  0x40, +1, +0, +2,   +1, 0,  0x10
		}, chood[] = {-1, -1, -1, 0, -1, +1, 0, +1, +1, +1, +1, 0, +1, -1, 0, -1};
		const int prow = 8, pcol = 2;
		int width = imgdata.sizes.width, height = imgdata.sizes.height, colors = imgdata.idata.colors;
		ushort(*image)[4] = imgdata.image;
		int* code[prow][pcol];

		lin_interpolate();

		std::vector<int> buffer(prow * pcol * 320);
		int* ip = buffer.data();
		for (int row = 0; row < prow; row++)
			for (int col = 0; col < pcol; col++) {
				code[row][col] = ip;
				const signed char* cp = terms;
				for (int t = 0; t < 64; t++) {
					int y1 = *cp++, x1 = *cp++, y2 = *cp++, x2 = *cp++, weight = *cp++, grads = *cp++;
					int color = fcol(row + y1 + 144, col + x1 + 144);
					if (fcol(row + y2 + 144, col + x2 + 144) != color) continue;
					int diag = (fcol(row, col + 1) == color && fcol(row + 1, col) == color) ? 2 : 1;
					if (abs(y1 - y2) == diag && abs(x1 - x2) == diag) continue;
					*ip++ = (y1 * width + x1) * 4 + color;
					*ip++ = (y2 * width + x2) * 4 + color;
					*ip++ = weight;
					for (int g = 0; g < 8; g++)
						if (grads & 1 << g) *ip++ = g;
					*ip++ = -1;
				}
				*ip++ = INT_MAX;
				cp = chood;
				for (int g = 0; g < 8; g++) {
					int y = *cp++, x = *cp++;
					*ip++ = (y * width + x) * 4;
					int color = fcol(row, col);
					if (fcol(row + y + 144, col + x + 144) != color && fcol(row + y * 2 + 144, col + x * 2 + 144) == color)
						*ip++ = (y * width + x) * 8 + color;
					else
						*ip++ = 0;
				}
			}

		nata::Pool& pool = nata::Pool::get();
		int first = 2, end = height - 2;
		if (end <= first || width <= 4) return;
		int band = std::max((end - first) / (pool.size() * 4), 16);
		int bands = (end - first + band - 1) / band;
		std::vector<std::vector<ushort>> held(bands); // the four rows each band keeps back
		size_t rowBytes = size_t(width - 4) * sizeof(*image);
		pool.forEach(bands, [&](int b, int) {
			int top = first + b * band, bottom = std::min(top + band, end);
			std::vector<ushort> ring(size_t(width) * 3 * 4);
			held[b].resize(size_t(width) * 4 * 4);
			auto brow = [&](int row) { return (ushort(*)[4])(ring.data() + size_t(row % 3) * width * 4); };
			auto store = [&](int row) {
				int slot = row < top + 2 ? row - top : row >= bottom - 2 ? row - (bottom - 2) + 2 : -1;
				ushort* to = slot < 0 ? image[row * width + 2] : &held[b][(size_t(slot) * width + 2) * 4];
				memcpy(to, brow(row)[2], rowBytes);
			};
			for (int row = top; row < bottom; row++) {
				ushort(*out)[4] = brow(row);
				for (int col = 2; col < width - 2; col++) {
					int gval[8] = {0}, sum[4] = {0}, g, t, num;
					ushort* pix = image[row * width + col];
					const int* ip = code[row % prow][col % pcol];
					while ((g = ip[0]) != INT_MAX) {
						int diff = std::abs(pix[g] - pix[ip[1]]) << ip[2];
						gval[ip[3]] += diff;
						ip += 5;
						if ((g = ip[-1]) == -1) continue;
						gval[g] += diff;
						while ((g = *ip++) != -1) gval[g] += diff;
					}
					ip++;
					int gmin = gval[0], gmax = gval[0];
					for (g = 1; g < 8; g++) {
						if (gmin > gval[g]) gmin = gval[g];
						if (gmax < gval[g]) gmax = gval[g];
					}
					if (gmax == 0) {
						memcpy(out[col], pix, sizeof *image);
						continue;
					}
					int thold = gmin + (gmax >> 1);
					int color = fcol(row, col);
					for (num = g = 0; g < 8; g++, ip += 2) {
						if (gval[g] <= thold) {
							for (int c = 0; c < colors; c++)
								if (c == color && ip[1])
									sum[c] += (pix[c] + pix[ip[1]]) >> 1;
								else
									sum[c] += pix[ip[0] + c];
							num++;
						}
					}
					for (int c = 0; c < colors; c++) {
						t = pix[color];
						if (c != color) t += (sum[c] - sum[color]) / num;
						out[col][c] = LIM(t, 0, 65535);
					}
				}
				if (row >= top + 2) store(row - 2);
			}
			for (int row = std::max(bottom - 2, top); row < bottom; row++) store(row);
		});
		for (int b = 0; b < bands; b++) {
			int top = first + b * band, bottom = std::min(top + band, end);
			for (int slot = 0; slot < 4; slot++) {
				int row = slot < 2 ? top + slot : bottom - 4 + slot;
				bool kept = slot < 2 ? row < bottom : row >= top + 2;
				if (kept) memcpy(image[row * width + 2], &held[b][(size_t(slot) * width + 2) * 4], rowBytes);
			}
		}
	}
};
