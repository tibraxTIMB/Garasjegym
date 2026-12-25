package no.garasjegym.start;
import android.net.Uri;
final class SpotifyGate {
 boolean signingIn;
 boolean account(Uri u){
  return "https".equals(u.getScheme())&&"accounts.spotify.com".equalsIgnoreCase(u.getEncodedAuthority());
 }
 boolean allow(String from,Uri to){
  if(to.toString().startsWith(MainActivity.URL)){signingIn=false;return true;}
  if(from==null||!account(to))return false;
  if(signingIn&&account(Uri.parse(from)))return true;
  if(!from.startsWith(MainActivity.URL)||!"/authorize".equals(to.getPath()))return false;
  if(!MainActivity.URL.equals(to.getQueryParameter("redirect_uri"))||!"code".equals(to.getQueryParameter("response_type"))||
      !"S256".equals(to.getQueryParameter("code_challenge_method"))||to.getQueryParameter("state")==null)return false;
  signingIn=true;return true;
 }
}

