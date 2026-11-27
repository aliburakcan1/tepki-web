import { ImageResponse } from 'next/og';
import { notFound } from 'next/navigation';
import { getVideoBySlug } from '@/lib/api-server';

export const alt = 'Tepki video';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function VideoShareImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const video = await getVideoBySlug(slug);
  if (!video) notFound();

  const title = Array.from(video.title);
  const shortTitle = title.length > 110 ? `${title.slice(0, 107).join('')}...` : video.title;

  return new ImageResponse(
    <div style={{
      width: '100%', height: '100%', display: 'flex', flexDirection: 'column',
      justifyContent: 'space-between', padding: 72, background: '#101b15', color: '#ffffff',
    }}>
      <div style={{ display: 'flex', color: '#4ade80', fontSize: 44, fontWeight: 700 }}>TEPKI</div>
      <div style={{ display: 'flex', fontSize: 64, fontWeight: 700, lineHeight: 1.2, overflow: 'hidden' }}>
        {shortTitle}
      </div>
      <div style={{ display: 'flex', color: '#bbf7d0', fontSize: 28 }}>tepki.social</div>
    </div>,
    size,
  );
}
