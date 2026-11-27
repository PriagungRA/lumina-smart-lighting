import { useLuminaStore } from './useLuminaStore'
import { linkState } from '../utils/linkState'

export function useLinkState() {
  const requested = useLuminaStore((state) => state.connectionRequest > 0)
  const connection = useLuminaStore((state) => state.connection)
  const device = useLuminaStore((state) => state.deviceAvailability)
  const hasState = useLuminaStore((state) => state.deviceState !== null)
  return linkState(requested, connection, device, hasState)
}
