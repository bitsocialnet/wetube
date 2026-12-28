/** Saves text as a file through the browser's download, without sending it anywhere. */
export const downloadText = (name: string, text: string, type = 'application/json') => {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // Safari starts the download after the click has returned.
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
};
