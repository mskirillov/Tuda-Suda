import { TripAccess } from '@/components/trips/TripAccess';
import { TripsList } from '@/components/trips/TripsList';

export default function TripsPage() {
  return (
    <TripAccess>
      <TripsList />
    </TripAccess>
  );
}
