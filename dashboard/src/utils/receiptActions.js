function nativeReceiptPlugin(capacitor) {
  if (!capacitor?.isNativePlatform?.()) return null;
  if (!capacitor.isPluginAvailable?.('ReceiptActions')) {
    throw new Error('Perbarui aplikasi Android untuk menyimpan atau mencetak kuitansi.');
  }
  return capacitor.Plugins?.ReceiptActions || capacitor.registerPlugin('ReceiptActions');
}

export async function saveNativeReceipt(blob, fileName, capacitor = window.Capacitor) {
  const plugin = nativeReceiptPlugin(capacitor);
  if (!plugin) throw new Error('Penyimpanan aplikasi tidak tersedia.');
  const data = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = () => reject(new Error('Gagal membaca PDF kuitansi.'));
    reader.readAsDataURL(blob);
  });
  return plugin.savePdf({ data, fileName });
}

export async function printReceipt(capacitor = window.Capacitor) {
  const plugin = nativeReceiptPlugin(capacitor);
  if (plugin) await plugin.printReceipt();
  else window.print();
}
