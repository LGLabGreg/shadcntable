import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeAll, vi } from 'vitest'

// jsdom has no popover, pointer capture or animation APIs. UI SDK's docs suggest these stubs.
HTMLElement.prototype.showPopover = vi.fn()
HTMLElement.prototype.hidePopover = vi.fn()
Element.prototype.getAnimations = vi.fn(() => [])
Element.prototype.animate = vi.fn(() =>
  Object.assign(new EventTarget(), {
    cancel: () => {},
    pause: () => {},
    finished: Promise.resolve(),
  }),
) as unknown as typeof Element.prototype.animate
document.head.append(
  Object.assign(document.createElement('style'), {
    textContent: '[popover] { display: block !important }',
  }),
)
HTMLElement.prototype.hasPointerCapture = vi.fn(() => false)
HTMLElement.prototype.setPointerCapture = vi.fn()
HTMLElement.prototype.releasePointerCapture = vi.fn()

// Mock scrolling (also missing in jsdom)
Element.prototype.scrollIntoView = vi.fn()
Element.prototype.scrollTo = vi.fn()

// Mock ResizeObserver as a proper class
class ResizeObserverMock {
  observe = vi.fn()
  unobserve = vi.fn()
  disconnect = vi.fn()
}

global.ResizeObserver = ResizeObserverMock

class IntersectionObserverMock {
  observe = vi.fn()
  unobserve = vi.fn()
  disconnect = vi.fn()
}

vi.stubGlobal('IntersectionObserver', IntersectionObserverMock)

beforeAll(() => {
  vi.stubGlobal('jest', {
    advanceTimersByTime: vi.advanceTimersByTime.bind(vi),
  })
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.clearAllMocks()
})
