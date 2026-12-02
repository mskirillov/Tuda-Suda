import { TripAccess } from '@/components/trips/TripAccess';
import { TripView } from '@/components/trips/TripView';

export default async function TripPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <TripAccess>
      <TripView key={id} id={id} />
    </TripAccess>
  );
}
