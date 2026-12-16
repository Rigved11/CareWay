// What a request's needs ask of a route, as far as the Verifier can check. Written for the Verifier alone: it does not
// share code with the Planner, so a mistake in one cannot hide a mistake in the other.
//
//   stepFree / wheelchair  -> every segment must be step-free
//   wheelchair             -> every segment must be at least the wheelchair minimum width (policy assumption)
//   walker                 -> every segment must be at least the walker minimum width (policy assumption)
//   rest                   -> advisory only; never changes a verdict (no approved seating threshold exists)

/** `needs` must already be a completed, validated needs object. `policy` must already be a valid policy. */
export function requirementsFor(needs, policy) {
  const widths = []
  const assumptionKeys = ['freshnessMs', 'futureSkewMs']
  if (needs.wheelchair === true) { widths.push(policy.values.wheelchairMinWidthCm); assumptionKeys.push('wheelchairMinWidthCm') }
  if (needs.walker === true) { widths.push(policy.values.walkerMinWidthCm); assumptionKeys.push('walkerMinWidthCm') }
  return {
    requireStepFree: needs.stepFree === true || needs.wheelchair === true,
    minWidthCm: widths.length ? Math.max(...widths) : null,
    assessRest: needs.rest === true,
    assumptionKeys,
  }
}
