export const openPdfBlob = (blob, previewWindow) => {
  const pdfUrl = URL.createObjectURL(blob);
  if (previewWindow && !previewWindow.closed) previewWindow.location.replace(pdfUrl);
  else window.location.assign(pdfUrl);
  window.setTimeout(() => URL.revokeObjectURL(pdfUrl), 300_000);
};
