import { isMailConfigured, sendWelcomeEmail } from './nodemailer'

export async function sendWelcomeForNewUser(email: string, name: string) {
  if (!isMailConfigured) return
  try {
    await sendWelcomeEmail({ email, name, intro: '' })
  } catch (error) {
    // Email delivery must not block account creation or the first login.
    console.error('Welcome email failed:', error)
  }
}
