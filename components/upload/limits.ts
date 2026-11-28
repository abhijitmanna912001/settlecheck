// Shared by the drop zone and the server action. Two files at this size fit in
// the default 1 MB server action body limit (and Vercel's request cap).
export const MAX_CSV_BYTES = 500 * 1024
