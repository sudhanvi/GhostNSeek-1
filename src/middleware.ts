
import { auth } from 'firebase-admin';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { NextRequest, NextResponse } from 'next/server';

// Initialize Firebase Admin SDK if it hasn't been already
if (!getApps().length) {
    initializeApp({
        credential: auth.cert({
            projectId: process.env.FIREBASE_PROJECT_ID,
            clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
            privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
        }),
    });
}

export async function middleware(req: NextRequest) {
    const idToken = req.cookies.get('idToken')?.value;

    if (!idToken) {
        // If no token, we can't do anything server-side that needs auth,
        // but we'll let the request through. The page itself will handle auth state.
        return NextResponse.next();
    }
    
    // Pass the token to the server component via request headers
    const requestHeaders = new Headers(req.headers);
    requestHeaders.set('Authorization', `Bearer ${idToken}`);

    return NextResponse.next({
        request: {
            headers: requestHeaders,
        },
    });
}

// This middleware will run on the clue page to pass the auth token
export const config = {
    matcher: '/clue/:path*',
};
