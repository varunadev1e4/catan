CATAN CLOCK & DICE - how to put it on your phone as an app

1. Go to https://app.netlify.com/drop on your computer.
2. Drag this whole folder (catan-clock-app) onto the page.
3. Netlify gives you a link like https://something.netlify.app
4. Open that link on your phone:
   - Android (Chrome): tap "Install as app" in Game setup, or menu (3 dots) > "Add to Home screen".
   - iPhone (Safari): tap Share > "Add to Home Screen".

PLAY ON MANY PHONES (one time setup, only for the admin)
1. Make a free project at https://supabase.com
2. SQL Editor > New query > paste the SQL shown in the app ("Play on many phones" > "How to set up Supabase") > Run.
3. Project Settings > API Keys > copy the Project URL and the anon / publishable key (NOT the secret key).
4. Open config.js (in this folder) with Notepad. Paste the URL and key between the quotes. Save.
5. Drag this folder onto Netlify again. Now nobody ever needs to type the keys.
6. In the app: Create room. Friends scan the QR code, open the invite link, or type the room code.

The admin can be a player or "Banker / admin only". Only the admin can change setup, scores and the board.
Players can roll and pass the turn only on their own turn.
