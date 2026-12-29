import { Asset } from 'expo-asset';
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import type { Archivo } from './tipos';
import { avisar } from './util';

/** Una imagen de la app lista para ponerla dentro de un documento. */
export async function imagen(modulo: number) {
  const a = Asset.fromModule(modulo);
  if (Platform.OS === 'web') return new URL(a.uri, window.location.href).href;
  await a.downloadAsync();
  return `data:image/png;base64,${await new File(a.localUri!).base64()}`;
}

/** En computadora abre la ventana de imprimir (ahí también se guarda como PDF); en el teléfono crea el PDF para enviarlo o imprimirlo. */
export async function imprimir(html: string) {
  if (Platform.OS !== 'web') {
    const { uri } = await Print.printToFileAsync({ html, width: 612, height: 792 });
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
    return;
  }
  document.getElementById('documento-impreso')?.remove();
  const marco = document.createElement('iframe');
  marco.id = 'documento-impreso';
  marco.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden';
  marco.srcdoc = html;
  await new Promise((listo) => {
    marco.onload = listo; // espera también al logo y al dibujo
    document.body.append(marco);
  });
  marco.contentWindow!.focus();
  marco.contentWindow!.print();
}

/** Manda una foto, video o documento por WhatsApp u otra app. Sale del número que esté abierto en ese teléfono. */
export async function compartir(a: Archivo) {
  const extension = /\.([a-z0-9]{1,5})(?:\?|$)/i.exec(a.url)?.[1]?.toLowerCase() ?? (a.tipo === 'video' ? 'mp4' : a.tipo === 'foto' ? 'jpg' : 'pdf');
  const nombre = `luxtor-${a.id}.${extension}`;
  if (Platform.OS !== 'web') {
    const destino = new File(Paths.cache, nombre);
    if (!destino.exists) await File.downloadFileAsync(a.url, destino);
    return Sharing.shareAsync(destino.uri);
  }
  const blob = await (await fetch(a.url)).blob();
  const files = [new window.File([blob], nombre, { type: blob.type })];
  if (navigator.canShare?.({ files })) {
    // Cerrar la ventana de compartir no es una falla.
    return navigator.share({ files }).catch((e) => { if (e.name !== 'AbortError') throw e; });
  }
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(blob);
  enlace.download = nombre;
  enlace.click();
  avisar('Archivo descargado', 'Esta computadora no puede mandarlo directo. Arrástralo al chat del cliente en WhatsApp Web.');
}
