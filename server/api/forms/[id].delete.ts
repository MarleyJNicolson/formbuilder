// Deletes a saved form.
export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  await formsRequest(event, `?id=eq.${encodeURIComponent(id ?? '')}`, { method: 'DELETE' })
  setResponseStatus(event, 204)
  return null
})
