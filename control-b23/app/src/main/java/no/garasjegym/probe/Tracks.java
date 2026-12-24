package no.garasjegym.probe;
import android.content.*;
import android.net.Uri;
final class Tracks {
 static final String[] artists={"Avenged Sevenfold","Darude","Survivor","ICE MC","System Of A Down"};
 static final String[] ids={"3gjZHTVaknOTY2R4CLtJfR","6Sy9BUbgFse0n0LPA5lwy5","7sZ5haLVwJM8ZQDZ4oe9Pg","4TkKakZhWIgFHWTSdPWtCx","0EYOdF5FCkgOJJla8DI2Md"};
 static boolean song(int action){return action>=50&&action<=54;}
 static String id(String input){
  String s=input.trim();
  if(s.matches("spotify:track:[a-zA-Z0-9]{22}"))return s.substring(14);
  java.util.regex.Matcher m=java.util.regex.Pattern.compile("https://open[.]spotify[.]com/(?:intl-[a-zA-Z-]+/)?track/([A-Za-z0-9]{22})/?(?:[?#].*)?").matcher(s);
  return m.matches()?m.group(1):null;
 }
 static String url(Deck d,int n){return "https://open.spotify.com/track/"+d.p.getString("songId"+n,ids[n]);}
 static String title(Deck d,int n){return d.p.getString("songTitle"+n,Deck.names[n+50]);}
 static String artist(Deck d,int n){return d.p.getString("songArtist"+n,artists[n]);}
 static void edit(Deck d,int n,String id,String name,String artist,String label){
  SharedPreferences.Editor e=d.p.edit();
  if(id==null){for(String s:new String[]{"Id","Title","Artist","Key"})e.remove("song"+s+n);}
  else e.putString("songId"+n,id).putString("songTitle"+n,name).putString("songArtist"+n,artist).putString("songKey"+n,label);
  e.apply();d.changed();
 }
 static void open(MainActivity a,int n){
  Uri link=Uri.parse(url(a.deck,n));
  try{a.startActivity(new Intent(Intent.ACTION_VIEW,link).setPackage("com.spotify.music"));}
  catch(RuntimeException noApp){
   try{a.startActivity(new Intent(Intent.ACTION_VIEW,link));}
   catch(RuntimeException noBrowser){a.hint("Fann ikkje Spotify eller nettlesar");}
  }
 }
}
