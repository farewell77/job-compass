import { ApplicationDetailView } from '@/components/applications/application-detail-view'

export default function ApplicationDetailPage({ params }: { params: { id: string } }) {
  return <ApplicationDetailView id={params.id} />
}