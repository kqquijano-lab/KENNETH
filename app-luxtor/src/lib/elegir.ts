import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import type { ArchivoLocal } from './tipos';

const deImagen = (a: ImagePicker.ImagePickerAsset): ArchivoLocal => {
  const video = a.type === 'video';
  return {
    uri: a.uri,
    nombre: a.fileName ?? (video ? 'video.mp4' : 'foto.jpg'),
    mime: a.mimeType ?? (video ? 'video/mp4' : 'image/jpeg'),
    tipo: video ? 'video' : 'foto',
    peso: a.fileSize,
  };
};

type Opciones = { videos?: boolean; varias?: boolean };

export async function deGaleria({ videos = false, varias = false }: Opciones = {}): Promise<ArchivoLocal[]> {
  const r = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: videos ? ['images', 'videos'] : ['images'],
    allowsMultipleSelection: varias,
    quality: 0.7,
  });
  return r.canceled ? [] : r.assets.map(deImagen);
}

export async function deCamara(modo: 'foto' | 'video'): Promise<ArchivoLocal[]> {
  const permiso = await ImagePicker.requestCameraPermissionsAsync();
  if (!permiso.granted) throw new Error('Activa el permiso de cámara para Luxtor en los ajustes del teléfono.');
  const r = await ImagePicker.launchCameraAsync({
    mediaTypes: modo === 'video' ? ['videos'] : ['images'],
    quality: 0.7,
    videoMaxDuration: 60,
  });
  return r.canceled ? [] : r.assets.map(deImagen);
}

export async function documento(): Promise<ArchivoLocal[]> {
  const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], multiple: true });
  if (r.canceled) return [];
  return r.assets.map((a) => ({
    uri: a.uri,
    nombre: a.name,
    mime: a.mimeType ?? 'application/pdf',
    tipo: a.mimeType?.startsWith('image/') ? 'foto' : 'documento',
    peso: a.size,
  }));
}
