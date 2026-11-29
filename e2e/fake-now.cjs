/* global process */
// Visual-only Node preload: freezes server-side Date without changing app source.
const fixed = process.env.VISUAL_FIXED_TIME;
if (fixed) {
  const RealDate = Date;
  const fixedMs = RealDate.parse(fixed);
  if (!Number.isNaN(fixedMs)) {
    function FixedDate(...args) {
      if (!new.target) return new RealDate(fixedMs).toString();
      return args.length === 0 ? new RealDate(fixedMs) : new RealDate(...args);
    }
    FixedDate.prototype = RealDate.prototype;
    Object.setPrototypeOf(FixedDate, RealDate);
    FixedDate.now = () => fixedMs;
    FixedDate.parse = RealDate.parse;
    FixedDate.UTC = RealDate.UTC;
    globalThis.Date = FixedDate;
  }
}
