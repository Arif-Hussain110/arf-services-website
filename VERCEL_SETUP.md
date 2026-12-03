# ARF Services on Vercel

## Project files
Extract the ZIP. The directory containing vercel.json, public/ and api/ is the Vercel project root. The public folder contains the four-language website and original downloads. The api folder contains the Node.js support function. Use the existing project for www.arfservices.click. Retain a copy of the current deployment and reconcile any live edits made since the supplied ZIP.

## Connect ticket storage
Create or select an Upstash Redis database for production and use its REST connection details. In Vercel Project Settings → Environment Variables add the following values. Keep them server-side.

| Variable | Value |
| --- | --- |
| UPSTASH_REDIS_REST_URL | HTTPS REST endpoint for the database |
| UPSTASH_REDIS_REST_TOKEN | Read-write REST token |
| ARF_ADMIN_PASSWORD | Unique password from a password manager, 16–512 characters, without leading or trailing spaces |

Use a separate database and password for Preview. Use a persistent database with eviction disabled and enable backups appropriate to your service plan. Protect each client’s private link as a password. Admin sessions expire after eight hours. Changing the password and redeploying invalidates previous sessions.

## Deploy
Use the Vercel project’s connected repository. Put this release on a branch with the files at the configured root. Use framework preset Other and the supplied public output directory. Remove obsolete project-level build overrides for the old website if present. The site needs no install or build command. Open a preview deployment before merging. For a project deployed from a local computer with the Vercel CLI, run vercel link from the extracted folder and select the existing project, then vercel for a preview. After verification, deploy the same source to production with vercel --prod. Keep the existing domain assignment.

## Test the preview
1. Open /pt/contact.html and submit a sample technical request. Save the private URL displayed after submission.
2. Sign in at /admin.html with the admin password. Open the request and send a reply.
3. Open the private URL in a separate browser, refresh, read the reply and send a follow-up.
4. Refresh the conversation in the admin desk, mark it Resolved, and sign out.
5. Download the catalogue and company profile and check mobile navigation.

## Daily support
Footer → Admin opens the inbox. Recent activity appears first. Each inquiry includes the contact details supplied by the client. Replies appear in the private conversation. Clients must keep their link and refresh it to see new replies. To notify someone by email or WhatsApp use the contact details they provided. If a client loses their link, verify their identity through an established contact channel before sharing case details. Requests submitted through the old website are outside this new database.

## Roman Urdu
ZIP extract karein. Vercel mein wohi ARF Services project select karein jis par aapka domain laga hai. Upar di hui teen settings Vercel mein private taur par add karein. Preview par client aur admin dono taraf se test karein. Uske baad production deploy karein. Website ke footer mein Admin se login hoga. Client ko jawab dekhne ke liye apna private link save karna hoga.
