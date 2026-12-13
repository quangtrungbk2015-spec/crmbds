import { QueryClient } from '@tanstack/react-query';


export const queryClientInstance = new QueryClient({
	defaultOptions: {
		queries: {
			refetchOnWindowFocus: false,
			retry: 1,
			// Offline mode answers from this device, so queries must run without a network too.
			networkMode: 'always',
		},
		mutations: { networkMode: 'always' },
	},
});
