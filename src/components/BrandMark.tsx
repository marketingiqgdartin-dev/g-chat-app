import { Image } from 'expo-image';

const SOURCE_WIDTH = 338;
const SOURCE_HEIGHT = 312;

type Props = {
  width?: number;
};

/** Garuda Intelligence shield. Width drives the height so the mark is never stretched. */
export function BrandMark({ width = 140 }: Props) {
  const height = Math.round((width * SOURCE_HEIGHT) / SOURCE_WIDTH);
  return (
    <Image
      source={require('../../assets/images/garuda-logo.png')}
      style={{ width, height }}
      contentFit="contain"
      accessibilityLabel="Garuda Intelligence"
    />
  );
}
