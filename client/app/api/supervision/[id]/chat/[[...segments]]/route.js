import { NextResponse } from 'next/server';
import { forwardRoleRequest } from '@/lib/backendApi';
import { chatQuery } from '@/lib/chatApi';
async function handler(request, { params }) {
  const { id, segments = [] } = await params;
  if (!/^[a-f0-9]{24}$/i.test(id) || segments.length > 1 || (segments.length && (segments[0] !== 'read' || request.method !== 'POST'))) return NextResponse.json({ message: 'Chat resource not found.' }, { status: 404 });
  const resource = `supervision/${id}/chat${segments.length ? '/read' : ''}`;
  return forwardRoleRequest(request, request.method === 'GET' ? chatQuery(resource, request) : resource, 'supervisor');
}
export { handler as GET, handler as POST };
