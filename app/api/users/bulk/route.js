import { createAdminClient } from '@/lib/supabase-server'
import { NextResponse } from 'next/server'

export async function POST(request) {
  try {
    const { users } = await request.json()
    if (!users?.length) return NextResponse.json({ error: 'No users provided' }, { status: 400 })

    const supabase = await createAdminClient()
    let created = 0
    const errors = []

    for (const user of users) {
      // Create auth user with a random temp password
      const tempPassword = crypto.randomUUID()
      const { data: authData, error: authErr } = await supabase.auth.admin.createUser({
        email: user.email,
        password: tempPassword,
        email_confirm: true,
        user_metadata: { name: user.name, role: user.role, phone: user.phone },
      })

      if (authErr) {
        // If user already exists, try to find and update profile only
        if (authErr.message.includes('already been registered')) {
          const { data: existing } = await supabase.auth.admin.listUsers()
          const existingUser = existing?.users?.find(u => u.email === user.email)
          if (existingUser) {
            await supabase.from('attendance_profiles').upsert({
              id: existingUser.id,
              name: user.name,
              email: user.email,
              phone: user.phone,
              role: user.role,
            })
            created++
          }
        } else {
          errors.push(`${user.email}: ${authErr.message}`)
        }
        continue
      }

      // Profile is auto-created via trigger, but upsert to ensure data
      if (authData.user) {
        await supabase.from('attendance_profiles').upsert({
          id: authData.user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
        })
        created++
      }
    }

    return NextResponse.json({ created, errors })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
