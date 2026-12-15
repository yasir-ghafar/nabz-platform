import { clearSession, getToken } from './session.js'

export function errorMessage(error) {
  if (error instanceof TypeError) return "Couldn't reach the Nabz API."
  return error?.message || 'Something went wrong'
}

export async function api(path, { method = 'GET', body } = {}) {
  const token = getToken()
  const response = await fetch(`/api${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  const text = await response.text()
  let data = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = null
    }
  }

  if (response.status === 401) {
    clearSession()
    if (window.location.pathname !== '/') window.location.assign('/')
    throw new Error(data?.error || 'Not authorized')
  }

  if (!response.ok) {
    throw new Error(data?.error || 'Something went wrong')
  }

  return data
}
