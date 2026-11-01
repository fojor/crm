/** Autopilot in demo mode follows a build flag, switched on only once Autopilot is open to all Sellers. */
export function isAutopilotDemoEnabled(): boolean {
  return (import.meta as any).env?.VITE_AUTOPILOT_DEMO === 'true';
}
