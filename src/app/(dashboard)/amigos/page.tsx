import { FriendsPage } from './_components/friends-page'

export default function Page({
  searchParams,
}: {
  searchParams: { dividir?: string | string[] }
}) {
  const { dividir } = searchParams
  return (
    <FriendsPage splitId={typeof dividir === 'string' ? dividir : undefined} />
  )
}
