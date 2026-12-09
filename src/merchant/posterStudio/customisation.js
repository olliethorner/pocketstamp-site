export const COLOUR_ROLES = Object.freeze({paper:"Poster background",main:"Main headline",reward:"Reward headline",secondary:"Secondary text",accent:"Decorative accents",border:"Border or frame"});
export const isHex = value => /^#[0-9a-f]{6}$/i.test(value || "");
export const defaultCopy = input => ({main:`Collect ${input.count} ${input.count===1?"stamp":"stamps"}.`,reward:input.reward});
export function validateCopy(copy) {
 for (const [role, limit] of [["main",100],["reward",300]]) {
  const text=copy?.[role], label=role==="main"?"Main headline":"Reward headline";
  if(typeof text!=="string" || !text.trim()) throw Error(`${label} cannot be empty.`);
  if(Array.from(text).length>limit) throw Error(`${label} must be ${limit} characters or fewer.`);
  // Reject embedded control and direction-changing characters; newline is intentional.
  // eslint-disable-next-line no-control-regex
  if(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/u.test(text)) throw Error(`${label} contains unsupported control characters. Remove them and try again.`);
 }
 return copy;
}
export function contradiction(copy,count) {
 const matches=[...`${copy.main}\n${copy.reward}`.matchAll(/\b(\d+)\s+stamps?\b/gi)];
 return matches.some(m=>Number(m[1])!==count) ? `Your wording mentions a different stamp count. Your programme still requires ${count} ${count===1?"stamp":"stamps"}. Please check it before printing.` : null;
}
