import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { View } from 'react-native';
import { T } from '../ui/base';
import { C } from '../ui/tema';

export default function Visor() {
  const { url, tipo, nota } = useLocalSearchParams<{ url: string; tipo: string; nota?: string }>();
  return (
    <View style={{ flex: 1, backgroundColor: C.fondo }}>
      {tipo === 'video' ? <Video url={url} /> : <Image source={url} style={{ flex: 1 }} contentFit="contain" accessibilityLabel={nota || 'Foto'} />}
      {nota ? <T style={{ padding: 20, paddingBottom: 36, textAlign: 'center' }}>{nota}</T> : null}
    </View>
  );
}

function Video({ url }: { url: string }) {
  const player = useVideoPlayer(url, (p) => p.play());
  return <VideoView player={player} style={{ flex: 1, width: '100%' }} contentFit="contain" nativeControls />;
}
