import { PrepView } from '@/components/ai/prep-view'

export default function AiPrepDetailPage({ params }: { params: { id: string } }) {
  return <PrepView applicationId={params.id} />
}