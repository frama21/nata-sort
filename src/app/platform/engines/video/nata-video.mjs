async function createModule(moduleArg={}){var moduleRtn;var Module=moduleArg;var ENVIRONMENT_IS_WEB=!!globalThis.window;var ENVIRONMENT_IS_WORKER=!!globalThis.WorkerGlobalScope;var ENVIRONMENT_IS_NODE=globalThis.process?.versions?.node&&globalThis.process?.type!="renderer";var thisProgram="./this.program";var _scriptName=import.meta.url;var scriptDirectory="";function locateFile(path){return scriptDirectory+path}var readAsync,readBinary;if(ENVIRONMENT_IS_WEB||ENVIRONMENT_IS_WORKER){try{scriptDirectory=new URL(".",_scriptName).href}catch{}{if(ENVIRONMENT_IS_WORKER){readBinary=url=>{var xhr=new XMLHttpRequest;xhr.open("GET",url,false);xhr.responseType="arraybuffer";xhr.send(null);return new Uint8Array(xhr.response)}}readAsync=async url=>{var response=await fetch(url,{credentials:"same-origin"});if(response.ok){return response.arrayBuffer()}throw new Error(response.status+" : "+response.url)}}}else{}var out=console.log.bind(console);var err=console.error.bind(console);var wasmBinary;var ABORT=false;class EmscriptenEH{}class EmscriptenSjLj extends EmscriptenEH{}var readyPromiseResolve,readyPromiseReject;var runtimeInitialized=false;function updateMemoryViews(){var b=wasmMemory.buffer;HEAP8=new Int8Array(b);HEAP16=new Int16Array(b);HEAPU8=new Uint8Array(b);HEAPU16=new Uint16Array(b);HEAP32=new Int32Array(b);HEAPU32=new Uint32Array(b);HEAPF32=new Float32Array(b);HEAPF64=new Float64Array(b);HEAP64=new BigInt64Array(b);HEAPU64=new BigUint64Array(b)}function preRun(){}function initRuntime(){runtimeInitialized=true;wasmExports["D"]()}function postRun(){}function abort(what){what=`Aborted(${what})`;err(what);ABORT=true;what+=". Build with -sASSERTIONS for more info.";var e=new WebAssembly.RuntimeError(what);readyPromiseReject?.(e);throw e}var wasmBinaryFile;function findWasmBinary(){if(Module["locateFile"]){return locateFile("nata-video.wasm")}return new URL("nata-video.wasm",import.meta.url).href}function getBinarySync(file){if(file==wasmBinaryFile&&wasmBinary){return new Uint8Array(wasmBinary)}if(readBinary){return readBinary(file)}throw"both async and sync fetching of the wasm failed"}async function getWasmBinary(binaryFile){if(!wasmBinary){try{var response=await readAsync(binaryFile);return new Uint8Array(response)}catch{}}return getBinarySync(binaryFile)}async function instantiateArrayBuffer(binaryFile,imports){try{var binary=await getWasmBinary(binaryFile);var instance=await WebAssembly.instantiate(binary,imports);return instance}catch(reason){err(`failed to asynchronously prepare wasm: ${reason}`);abort(reason)}}async function instantiateAsync(binary,binaryFile,imports){if(!binary){try{var response=fetch(binaryFile,{credentials:"same-origin"});var instantiationResult=await WebAssembly.instantiateStreaming(response,imports);return instantiationResult}catch(reason){err(`wasm streaming compile failed: ${reason}`);err("falling back to ArrayBuffer instantiation")}}return instantiateArrayBuffer(binaryFile,imports)}function getWasmImports(){var imports={a:wasmImports};return imports}async function createWasm(){function receiveInstance(instance,module){wasmExports=instance.exports;assignWasmExports(wasmExports);updateMemoryViews();return wasmExports}function receiveInstantiationResult(result){return receiveInstance(result["instance"])}var info=getWasmImports();wasmBinaryFile??=findWasmBinary();var result=await instantiateAsync(wasmBinary,wasmBinaryFile,info);var exports=receiveInstantiationResult(result);return exports}class ExitStatus{name="ExitStatus";constructor(status){this.message=`Program terminated with exit(${status})`;this.status=status}}var HEAP16;var HEAP32;var HEAP64;var HEAP8;var HEAPF32;var HEAPF64;var HEAPU16;var HEAPU32;var HEAPU64;var HEAPU8;var UTF8Decoder=globalThis.TextDecoder&&new TextDecoder;var findStringEnd=(heapOrArray,idx,maxBytesToRead,ignoreNul)=>{var maxIdx=idx+maxBytesToRead;if(ignoreNul)return maxIdx;while(heapOrArray[idx]&&!(idx>=maxIdx))++idx;return idx};var UTF8ArrayToString=(heapOrArray,idx=0,maxBytesToRead,ignoreNul)=>{var endPtr=findStringEnd(heapOrArray,idx,maxBytesToRead,ignoreNul);if(endPtr-idx>16&&heapOrArray.buffer&&UTF8Decoder){return UTF8Decoder.decode(heapOrArray.subarray(idx,endPtr))}var str="";while(idx<endPtr){var u0=heapOrArray[idx++];if(!(u0&128)){str+=String.fromCharCode(u0);continue}var u1=heapOrArray[idx++]&63;if((u0&224)==192){str+=String.fromCharCode((u0&31)<<6|u1);continue}var u2=heapOrArray[idx++]&63;if((u0&240)==224){u0=(u0&15)<<12|u1<<6|u2}else{u0=(u0&7)<<18|u1<<12|u2<<6|heapOrArray[idx++]&63}if(u0<65536){str+=String.fromCharCode(u0)}else{var ch=u0-65536;str+=String.fromCharCode(55296|ch>>10,56320|ch&1023)}}return str};var UTF8ToString=(ptr,maxBytesToRead,ignoreNul)=>ptr?UTF8ArrayToString(HEAPU8,ptr,maxBytesToRead,ignoreNul):"";var ___assert_fail=(condition,filename,line,func)=>abort(`Assertion failed: ${UTF8ToString(condition)}, at: `+[filename?UTF8ToString(filename):"unknown filename",line,func?UTF8ToString(func):"unknown function"]);var SYSCALLS={varargs:undefined,getStr(ptr){var ret=UTF8ToString(ptr);return ret}};function ___syscall_fcntl64(fd,cmd,varargs){SYSCALLS.varargs=varargs;return 0}function ___syscall_ioctl(fd,op,varargs){SYSCALLS.varargs=varargs;return 0}function ___syscall_openat(dirfd,path,flags,varargs){SYSCALLS.varargs=varargs}var __abort_js=()=>abort("");var INT53_MAX=9007199254740992;var INT53_MIN=-9007199254740992;var bigintToI53Checked=num=>num<INT53_MIN||num>INT53_MAX?NaN:Number(num);function __gmtime_js(time,tmPtr){time=bigintToI53Checked(time);var date=new Date(time*1e3);HEAP32[tmPtr>>2]=date.getUTCSeconds();HEAP32[tmPtr+4>>2]=date.getUTCMinutes();HEAP32[tmPtr+8>>2]=date.getUTCHours();HEAP32[tmPtr+12>>2]=date.getUTCDate();HEAP32[tmPtr+16>>2]=date.getUTCMonth();HEAP32[tmPtr+20>>2]=date.getUTCFullYear()-1900;HEAP32[tmPtr+24>>2]=date.getUTCDay();var start=Date.UTC(date.getUTCFullYear(),0,1,0,0,0,0);var yday=(date.getTime()-start)/(1e3*60*60*24)|0;HEAP32[tmPtr+28>>2]=yday}var isLeapYear=year=>year%4===0&&(year%100!==0||year%400===0);var MONTH_DAYS_LEAP_CUMULATIVE=[0,31,60,91,121,152,182,213,244,274,305,335];var MONTH_DAYS_REGULAR_CUMULATIVE=[0,31,59,90,120,151,181,212,243,273,304,334];var ydayFromDate=date=>{var leap=isLeapYear(date.getFullYear());var monthDaysCumulative=leap?MONTH_DAYS_LEAP_CUMULATIVE:MONTH_DAYS_REGULAR_CUMULATIVE;var yday=monthDaysCumulative[date.getMonth()]+date.getDate()-1;return yday};function __localtime_js(time,tmPtr){time=bigintToI53Checked(time);var date=new Date(time*1e3);HEAP32[tmPtr>>2]=date.getSeconds();HEAP32[tmPtr+4>>2]=date.getMinutes();HEAP32[tmPtr+8>>2]=date.getHours();HEAP32[tmPtr+12>>2]=date.getDate();HEAP32[tmPtr+16>>2]=date.getMonth();HEAP32[tmPtr+20>>2]=date.getFullYear()-1900;HEAP32[tmPtr+24>>2]=date.getDay();var yday=ydayFromDate(date)|0;HEAP32[tmPtr+28>>2]=yday;HEAP32[tmPtr+36>>2]=-(date.getTimezoneOffset()*60);var start=new Date(date.getFullYear(),0,1);var summerOffset=new Date(date.getFullYear(),6,1).getTimezoneOffset();var winterOffset=start.getTimezoneOffset();var dst=(summerOffset!=winterOffset&&date.getTimezoneOffset()==Math.min(winterOffset,summerOffset))|0;HEAP32[tmPtr+32>>2]=dst}var stringToUTF8Array=(str,heap,outIdx,maxBytesToWrite)=>{if(!(maxBytesToWrite>0))return 0;var startIdx=outIdx;var endIdx=outIdx+maxBytesToWrite-1;for(var i=0;i<str.length;++i){var u=str.codePointAt(i);if(u<=127){if(outIdx>=endIdx)break;heap[outIdx++]=u}else if(u<=2047){if(outIdx+1>=endIdx)break;heap[outIdx++]=192|u>>6;heap[outIdx++]=128|u&63}else if(u<=65535){if(outIdx+2>=endIdx)break;heap[outIdx++]=224|u>>12;heap[outIdx++]=128|u>>6&63;heap[outIdx++]=128|u&63}else{if(outIdx+3>=endIdx)break;heap[outIdx++]=240|u>>18;heap[outIdx++]=128|u>>12&63;heap[outIdx++]=128|u>>6&63;heap[outIdx++]=128|u&63;i++}}heap[outIdx]=0;return outIdx-startIdx};var stringToUTF8=(str,outPtr,maxBytesToWrite)=>stringToUTF8Array(str,HEAPU8,outPtr,maxBytesToWrite);var __tzset_js=(timezone,daylight,std_name,dst_name)=>{var currentYear=(new Date).getFullYear();var winter=new Date(currentYear,0,1);var summer=new Date(currentYear,6,1);var winterOffset=winter.getTimezoneOffset();var summerOffset=summer.getTimezoneOffset();var stdTimezoneOffset=Math.max(winterOffset,summerOffset);HEAPU32[timezone>>2]=stdTimezoneOffset*60;HEAP32[daylight>>2]=Number(winterOffset!=summerOffset);var extractZone=timezoneOffset=>{var sign=timezoneOffset>=0?"-":"+";var absOffset=Math.abs(timezoneOffset);var hours=String(Math.floor(absOffset/60)).padStart(2,"0");var minutes=String(absOffset%60).padStart(2,"0");return`UTC${sign}${hours}${minutes}`};var winterName=extractZone(winterOffset);var summerName=extractZone(summerOffset);if(summerOffset<winterOffset){stringToUTF8(winterName,std_name,17);stringToUTF8(summerName,dst_name,17)}else{stringToUTF8(winterName,dst_name,17);stringToUTF8(summerName,std_name,17)}};var _emscripten_get_now=()=>performance.now();var _emscripten_date_now=()=>Date.now();var nowIsMonotonic=1;var checkWasiClock=clock_id=>clock_id>=0&&clock_id<=3;function _clock_time_get(clk_id,ignored_precision,ptime){ignored_precision=bigintToI53Checked(ignored_precision);if(!checkWasiClock(clk_id)){return 28}var now;if(clk_id===0){now=_emscripten_date_now()}else if(nowIsMonotonic){now=_emscripten_get_now()}else{return 52}var nsec=Math.round(now*1e3*1e3);HEAP64[ptime>>3]=BigInt(nsec);return 0}var getHeapMax=()=>2147483648;var alignMemory=(size,alignment)=>Math.ceil(size/alignment)*alignment;var growMemory=size=>{var oldHeapSize=wasmMemory.buffer.byteLength;var pages=(size-oldHeapSize+65535)/65536|0;try{wasmMemory.grow(pages);updateMemoryViews();return 1}catch(e){}};var _emscripten_resize_heap=requestedSize=>{var oldSize=HEAPU8.length;requestedSize>>>=0;var maxHeapSize=getHeapMax();if(requestedSize>maxHeapSize){return false}for(var cutDown=1;cutDown<=4;cutDown*=2){var overGrownHeapSize=oldSize*(1+.2/cutDown);overGrownHeapSize=Math.min(overGrownHeapSize,requestedSize+100663296);var newSize=Math.min(maxHeapSize,alignMemory(Math.max(requestedSize,overGrownHeapSize),65536));var replacement=growMemory(newSize);if(replacement){return true}}return false};var ENV={};var getExecutableName=()=>thisProgram||"./this.program";var getEnvStrings=()=>{if(!getEnvStrings.strings){var lang=(globalThis.navigator?.language??"C").replace("-","_")+".UTF-8";var env={USER:"web_user",LOGNAME:"web_user",PATH:"/",PWD:"/",HOME:"/home/web_user",LANG:lang,_:getExecutableName()};for(var x in ENV){if(ENV[x]===undefined)delete env[x];else env[x]=ENV[x]}var strings=[];for(var x in env){strings.push(`${x}=${env[x]}`)}getEnvStrings.strings=strings}return getEnvStrings.strings};var _environ_get=(__environ,environ_buf)=>{var bufSize=0;var envp=0;for(var string of getEnvStrings()){var ptr=environ_buf+bufSize;HEAPU32[__environ+envp>>2]=ptr;bufSize+=stringToUTF8(string,ptr,Infinity)+1;envp+=4}return 0};var lengthBytesUTF8=str=>{var len=0;for(var i=0;i<str.length;++i){var c=str.charCodeAt(i);if(c<=127){len++}else if(c<=2047){len+=2}else if(c>=55296&&c<=57343){len+=4;++i}else{len+=3}}return len};var _environ_sizes_get=(penviron_count,penviron_buf_size)=>{var strings=getEnvStrings();HEAPU32[penviron_count>>2]=strings.length;var bufSize=0;for(var string of strings){bufSize+=lengthBytesUTF8(string)+1}HEAPU32[penviron_buf_size>>2]=bufSize;return 0};var _fd_close=fd=>52;var _fd_fdstat_get=(fd,pbuf)=>{var rightsBase=0;var rightsInheriting=0;var flags=0;{var type=2;if(fd==0){rightsBase=2}else if(fd==1||fd==2){rightsBase=64}flags=1}HEAP8[pbuf]=type;HEAP16[pbuf+2>>1]=flags;HEAP64[pbuf+8>>3]=BigInt(rightsBase);HEAP64[pbuf+16>>3]=BigInt(rightsInheriting);return 0};var _fd_read=(fd,iov,iovcnt,pnum)=>52;function _fd_seek(fd,offset,whence,newOffset){offset=bigintToI53Checked(offset);return 70}var printCharBuffers=[null,[],[]];var printChar=(stream,curr)=>{var buffer=printCharBuffers[stream];if(curr===0||curr===10){(stream===1?out:err)(UTF8ArrayToString(buffer));buffer.length=0}else{buffer.push(curr)}};var _fd_write=(fd,iov,iovcnt,pnum)=>{var num=0;for(var i=0;i<iovcnt;i++){var ptr=HEAPU32[iov>>2];var len=HEAPU32[iov+4>>2];iov+=8;for(var j=0;j<len;j++){printChar(fd,HEAPU8[ptr+j])}num+=len}HEAPU32[pnum>>2]=num;return 0};{if(Module["print"])out=Module["print"];if(Module["printErr"])err=Module["printErr"];if(Module["wasmBinary"])wasmBinary=Module["wasmBinary"]}Module["UTF8ToString"]=UTF8ToString;function js_read(id,dst,pos,len){return Module["read"](id,dst,pos,len)}function js_info(container,duration,bitrate,video,audio){Module["onInfo"](UTF8ToString(container),duration,bitrate,video,audio)}function js_tag(key,value){Module["onTag"](UTF8ToString(key),UTF8ToString(value))}function js_decoder(name){Module["onDecoder"](UTF8ToString(name))}function js_stream(index,video,decodable,codec,cs,desc,desc_size,w,h,dw,dh,rotation,fps,interlaced,rate,channels){Module["onStream"](index,video,decodable,UTF8ToString(codec),UTF8ToString(cs),desc,desc_size,w,h,dw,dh,rotation,fps,interlaced,rate,channels)}function js_packet(stream,pts,dts,dur,tb,start,key,data,size){Module["onPacket"](stream,pts,dts,dur,tb,start,key,data,size)}function js_side(type,data,size){Module["onSide"](type,data,size)}function js_picture(pts,w,h,data,size,matrix,full){Module["onPicture"](pts,w,h,data,size,matrix,full)}function js_sound(pts,rate,channels,l,r,samples){Module["onSound"](pts,rate,channels,l,r,samples)}var _nv_decoders,_nv_close,_nv_open,_nv_next,_nv_seek,_nv_decode,_free,_malloc,memory,__indirect_function_table,wasmMemory;function assignWasmExports(wasmExports){_nv_decoders=Module["_nv_decoders"]=wasmExports["E"];_nv_close=Module["_nv_close"]=wasmExports["F"];_nv_open=Module["_nv_open"]=wasmExports["G"];_nv_next=Module["_nv_next"]=wasmExports["H"];_nv_seek=Module["_nv_seek"]=wasmExports["I"];_nv_decode=Module["_nv_decode"]=wasmExports["J"];_free=Module["_free"]=wasmExports["K"];_malloc=Module["_malloc"]=wasmExports["L"];memory=wasmMemory=Module["wasmMemory"]=wasmExports["C"];__indirect_function_table=wasmExports["__indirect_function_table"]}var wasmImports={a:___assert_fail,b:___syscall_fcntl64,z:___syscall_ioctl,l:___syscall_openat,w:__abort_js,m:__gmtime_js,n:__localtime_js,o:__tzset_js,v:_clock_time_get,u:_emscripten_date_now,c:_emscripten_get_now,k:_emscripten_resize_heap,s:_environ_get,t:_environ_sizes_get,y:_fd_close,q:_fd_fdstat_get,x:_fd_read,p:_fd_seek,d:_fd_write,B:js_decoder,A:js_info,h:js_packet,f:js_picture,i:js_read,g:js_side,e:js_sound,j:js_stream,r:js_tag};function run(){preRun();function doRun(){Module["calledRun"]=true;if(ABORT)return;initRuntime();readyPromiseResolve?.(Module);postRun()}{doRun()}}var wasmExports;wasmExports=await (createWasm());run();if(runtimeInitialized){moduleRtn=Module}else{moduleRtn=new Promise((resolve,reject)=>{readyPromiseResolve=resolve;readyPromiseReject=reject})}
;return moduleRtn}
// ---- NATA's API over the module above (from scripts/engines/video/api.js). Contract: nata-video.d.mts ----

const MATRIX = ["bt601", "bt709", "bt2020"]

// A fresh view each time: the memory grows.
const heapOf = M => new Uint8Array(M.wasmMemory.buffer)

/**
 * Instantiates the module and binds its callbacks to a fresh state.
 * @param {ArrayBuffer | Uint8Array} [wasmBinary] the wasm file, fetched by the module when absent
 * @returns {Promise<object>} the module and its state
 */
async function instantiate(wasmBinary) {
  const state = { sources: new Map(), out: null, failure: null }
  const options = { print: () => {}, printErr: () => {} }
  if (wasmBinary) options.wasmBinary = wasmBinary
  const M = await createModule(options)
  const heap = () => heapOf(M)
  const copy = (ptr, size) => heap().slice(ptr, ptr + size)
  M.read = (id, dst, pos, len) => {
    try {
      const bytes = state.sources.get(id).read(pos, len)
      const n = Math.min(bytes.length, len)
      heap().set(n === bytes.length ? bytes : bytes.subarray(0, n), dst)
      return n
    } catch (error) {
      state.failure = error
      return -1
    }
  }
  M.onInfo = (container, duration, bitrate, video, audio) => {
    state.out = { container, duration, bitrate, tags: {}, streams: [], video, audio }
  }
  M.onTag = (key, value) => {
    if (key !== "__proto__") state.out.tags[key] = value
  }
  const decoders = []
  M.onDecoder = name => decoders.push(name)
  M._nv_decoders()
  M.onStream = (
    index,
    video,
    decodable,
    codec,
    cs,
    desc,
    descSize,
    w,
    h,
    dw,
    dh,
    rotation,
    fps,
    interlaced,
    rate,
    channels
  ) => {
    state.out.streams.push({
      index,
      kind: video ? "video" : "audio",
      codec,
      decodable: !!decodable,
      codecString: cs || null,
      description: descSize ? copy(desc, descSize) : null,
      width: w,
      height: h,
      displayWidth: dw,
      displayHeight: dh,
      rotation,
      fps,
      interlaced: !!interlaced,
      sampleRate: rate,
      channels
    })
  }
  M.onPacket = (stream, pts, dts, duration, tb, start, key, data, size) => {
    const t = Number.isNaN(pts) ? dts : pts
    state.out = {
      packet: {
        stream,
        pts: Number.isNaN(t) ? 0 : t * tb - start,
        duration: duration * tb,
        key: !!key,
        data: copy(data, size)
      },
      raw: { pts, dts, duration, side: [] }
    }
  }
  M.onSide = (type, data, size) => state.out.raw.side.push({ type, data: copy(data, size) })
  M.onPicture = (pts, width, height, data, size, matrix, full) => {
    state.out.push({ pts, width, height, data: copy(data, size), matrix: MATRIX[matrix], fullRange: !!full })
  }
  M.onSound = (pts, sampleRate, channels, left, right, samples) => {
    const plane = ptr => new Float32Array(M.wasmMemory.buffer, ptr, samples).slice()
    state.out.push({ pts, sampleRate, planes: channels > 1 ? [plane(left), plane(right)] : [plane(left)] })
  }
  return { M, state, decoders }
}

/**
 * Creates NATA's video engine. Calls on the result are synchronous (made for a Web Worker).
 * @param {object} [options] wasmBinary: the wasm file, fetched by the module when absent
 * @returns {Promise<import("./nata-video.d.mts").NataVideo>} the engine
 */
export default async function createNataVideo(options = {}) {
  const wasmBinary = options.wasmBinary
  let engine = await instantiate(wasmBinary)
  let spare = null
  const prepareSpare = () => {
    instantiate(wasmBinary).then(
      made => (spare = made),
      () => {}
    )
  }
  prepareSpare()
  let ids = 0
  const swap = () => {
    if (!engine.dead || !spare) return
    engine = spare
    spare = null
    prepareSpare()
  }

  /**
   * A trap or abort leaves the instance unusable: drop it (every file open on it) and switch to the spare.
   * @param {object} broken the instance that failed
   */
  const discard = broken => {
    broken.dead = true
    if (broken !== engine) return
    if (spare) swap()
    else prepareSpare()
  }

  return {
    /** Names of the decoders built in; codecs without one are for the user's device. */
    decoders: engine.decoders,
    /**
     * Opens a video file. Throws an Error when it cannot be read; the instance stays usable.
     * @param {import("./nata-video.d.mts").VideoSource} source the file
     * @returns {import("./nata-video.d.mts").OpenVideo} the open file
     */
    open(source) {
      swap()
      const own = engine
      const { M, state } = own
      const id = ++ids
      let ctx = 0
      let closed = false
      const run = fn => {
        if (own.dead) throw new Error("video engine: this file's decoder crashed, open it again")
        if (closed) throw new Error("video engine: the file is closed")
        state.failure = null
        try {
          return fn()
        } catch (error) {
          discard(own)
          throw new Error("video engine crashed: " + (error?.message ?? error), { cause: error })
        }
      }
      const failed = what =>
        new Error("video engine: " + what, state.failure ? { cause: state.failure } : undefined)

      state.sources.set(id, source)
      const info = run(() => {
        state.out = null
        ctx = M._nv_open(id, source.size)
        return ctx ? state.out : null
      })
      if (!info) {
        state.sources.delete(id)
        throw failed("this file cannot be read")
      }

      const hidden = new WeakMap() // packet -> the demuxer's own timestamps and side data
      const decode = (kind, packet, maxSide) => {
        const out = []
        const result = run(() => {
          let data = 0
          let side = 0
          let raw = { pts: NaN, dts: NaN, duration: 0, side: [] }
          try {
            if (packet) {
              raw = hidden.get(packet) ?? raw
              data = M._malloc(packet.data.length || 1)
              side = M._malloc(raw.side.reduce((n, s) => n + 8 + s.data.length, 1))
              if (!data || !side) throw new RangeError("out of memory")
              heapOf(M).set(packet.data, data)
              let at = side
              for (const s of raw.side) {
                const view = new DataView(M.wasmMemory.buffer, at, 8)
                view.setInt32(0, s.type, true)
                view.setInt32(4, s.data.length, true)
                heapOf(M).set(s.data, at + 8)
                at += 8 + s.data.length
              }
            }
            state.out = out
            return M._nv_decode(
              ctx,
              kind,
              data,
              packet ? packet.data.length : 0,
              raw.pts,
              raw.dts,
              raw.duration,
              packet?.key ? 1 : 0,
              side,
              raw.side.length,
              maxSide
            )
          } finally {
            M._free(data)
            M._free(side)
          }
        })
        if (result < 0) throw failed("no decoder for this stream")
        return out
      }

      return {
        info,
        /**
         * The next packet of the best video or audio stream, null at the end.
         * @returns {object | null} the packet
         */
        next: () =>
          run(() => {
            state.out = null
            if (!M._nv_next(ctx)) {
              if (state.failure) throw new Error(String(state.failure))
              return null
            }
            hidden.set(state.out.packet, state.out.raw)
            return state.out.packet
          }),
        /**
         * Seeks to the key frame at or before the time and resets the decoders.
         * @param {number} seconds the time
         */
        seek: seconds => {
          const ok = run(() => M._nv_seek(ctx, Number.isFinite(seconds) ? Math.max(seconds, 0) : 0))
          if (!ok) throw failed("cannot seek in this file")
        },
        decodeVideo: (packet, maxSide = 0) => decode(0, packet, maxSide),
        decodeAudio: packet => decode(1, packet, 0),
        close: () => {
          if (closed || own.dead) return
          run(() => M._nv_close(ctx))
          closed = true
          state.sources.delete(id)
        }
      }
    }
  }
}
