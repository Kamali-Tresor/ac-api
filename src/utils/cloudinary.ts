export function getOptimizedUrl(
  url: string,
  width: number,
  height: number,
): string {
  const transformations = `w_${width},h_${height},c_fill,f_auto,q_auto`;
  return url.replace("/upload/", `/upload/${transformations}/`);
}
