const pendingDomain = '@pending.budget-tracker.invalid'

export function pendingEmailForClerkUser(clerkUserId: string) {
  return `${clerkUserId}${pendingDomain}`
}

export function isPendingEmail(email: string) {
  return email.endsWith(pendingDomain)
}
