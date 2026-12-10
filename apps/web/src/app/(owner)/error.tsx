'use client';

import { RouteError, type RouteErrorProps } from '@/components/errors/RouteError';

const OwnerError = ({ retry }: RouteErrorProps) => <RouteError retry={retry} heading="h2" />;

export default OwnerError;
