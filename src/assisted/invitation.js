const KEY='pocketstamp.assisted.invitation.v1';
// Fragment never reaches the server. Erase it before rendering or authentication.
export function captureInvitation({location,history,storage}) {
 const value=new URLSearchParams(location.hash.slice(1)).get('invite');
 if(location.hash)history.replaceState(null,'',location.pathname+location.search);
 if(value&&/^[A-Za-z0-9_-]{43}$/.test(value)){storage.setItem(KEY,value);return value;}
 const previous=storage.getItem(KEY);return previous&&/^[A-Za-z0-9_-]{43}$/.test(previous)?previous:null;
}
export function clearInvitation(storage){storage.removeItem(KEY);}
