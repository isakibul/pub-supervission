import { forwardDepartmentRequest } from '@/lib/departmentApi';
const handler = request => forwardDepartmentRequest(request, 'rubrics');
export { handler as GET, handler as POST };
