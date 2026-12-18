import { createContext, useContext } from 'react'

export interface NavigateTransitionOptions {
  state?: unknown
  replace?: boolean
}

export interface RouteTransitionValue {
  navigateTo: (to: string, options?: NavigateTransitionOptions) => void
}

export const RouteTransitionContext = createContext<RouteTransitionValue>({
  navigateTo: () => undefined,
})

export function useRouteTransition(): RouteTransitionValue {
  return useContext(RouteTransitionContext)
}
