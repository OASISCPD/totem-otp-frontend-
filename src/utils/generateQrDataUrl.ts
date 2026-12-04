/** Load the encoder only for screens that actually display a voucher. */
export async function generateQrDataUrl(value: string): Promise<string> {
  const { default: QRCode } = await import("qrcode");
  return QRCode.toDataURL(value, {
    width: 300,
    margin: 0,
    color: { dark: "#000000", light: "#FFFFFF" },
  });
}
