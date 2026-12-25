package no.garasjegym.start;
import android.content.*;
final class Deck {
 static final String[] titles={"Musikk","Lys","WOD","Gruppe","PT","Sykkel","Låtar"};
 static final int[] keys={1,2,3,4,5,6,0x25,0x30,0x31,0x33,0x34,0x35};
 static final String[] slots={"Skjerm 1","Skjerm 2","Skjerm 3","Skjerm 4","Skjerm 5","Skjerm 6","Venstre knapp","Midtknapp","Høgre knapp","Stort hjul","Venstre småhjul","Høgre småhjul"};
 static final String[] names={"Av","Start / pause","+ Runde","Øvingar","Opne GG","+ Sett","Angre sett","Start kvile","Stopp kvile","+15 sek","−15 sek","Førre","Spel / pause","Neste","Volum −","Demp","Volum +","Grunnlys","Gjer klar","Arbeid","Kvilelys","Ferdig","Auto GG","Dim ned","Dim opp","Neste lys","Stoppeklokke","Ny måling","Spotify","Lys av","+ Rep","− Rep","Førre lys","Dagens WOD","Gruppetimar","PT Studio","Treningslogg","Opne app","WOD-bibliotek","Treningsplan","Musikk","Lys","WOD","Roing · PM5","PURE ERG","Fri sykling","Sykkelintervall","Sykkel-WOD","Gir ned","Gir opp","Hail to the King","Sandstorm","Eye of the Tiger","Think About the Way","B.Y.O.B.","Tilbake til trening","Låtar","Start trening"};
 static final String[] symbols={"—","PLAY","+1","LIST","GG","BAR","−1","TIME","STOP","+15","−15","PREV","PLAY","NEXT","−","−","+","SUN","KLAR","BOLT","MOON","MÅL","AUTO","−","+","SUN","TIME","0","SPOT","OFF","+1","−1","SUN","CAL","TEAM","USER","LOG","APPS","BOOK","PLAN","MUSIC","SUN","WOD","PM5","ERG","PLAY","TIME","WOD","−","+","CROWN","STORM","EYE","DISC","BOLT","BACK","SPOT","BOLT"};
 static final int[][] presets={{11,12,13,56,15,22},{17,19,20,18,21,22},{1,2,3,33,5,22},{1,3,15,34,33,22},{1,5,15,35,36,22},{45,46,47,48,49,15},{50,51,52,53,54,55}};
 static final int[] extra={40,41,42,12,22,15};
 static final int[] colors={0xffffad52,0xff68debd,0xff7dbaff,0xffc1a6ff,0xffff7d8d,0xfff4f7fc};
 static final String[] wheels={"Volum","Lysstyrke","Førre eller neste låt"};
 static final String[] shortNames={"AV","START","RUNDE","ØVING","GG","SETT","ANGRE","KVILE","STOPP","+15 S","−15 S","FØRRE","SPEL","NESTE","LÅG","DEMP","HØG","KVITT","KLAR","JOBB","KVILE","MÅL","AUTO","DIM −","DIM +","FARGE","TID","NULL","SPOTIFY","AV","REP +","REP −","FARGE","DAGENS","TIMAR","PT","LOGG","APP","WOD","PLAN","LYD","LYS","WOD","ROING","SYKKEL","FRI","DRAG","WOD","GIR −","GIR +","KING","STORM","TIGER","ICE MC","BYOB","ATT","LÅTAR","TRENING"};
 final android.content.Context ctx;
 final SharedPreferences p;
 Deck(Context c){ctx=c.getApplicationContext();p=c.getSharedPreferences("deck10",0);}
 int lastTraining(){int j=p.getInt("trainingReturn",2);return j>=2&&j<=5?j:2;}
 int destination(int action){
  if(action==55)return lastTraining();
  if(action==56)return 6;
  if(action==40)return 0;
  if(action==41)return 1;
  return 2;
 }
 void choose(int n){
  SharedPreferences.Editor e=p.edit().putInt("profile",n);
  if(n>=2&&n<=5)e.putInt("trainingReturn",n);
  else if(profile()>=2&&profile()<=5)e.putInt("trainingReturn",profile());
  e.apply();
 }
 int profile(){return p.getInt("profile",2);}
 String k(int i){return "p"+profile()+"."+i+".";}
 static volatile boolean timerOpen;
 int action(int i){if(i==0&&profile()==2&&!timerOpen&&!p.contains(k(i)+"a"))return 57;if(i>=6&&i<=8)return extra[i-6];return p.getInt(k(i)+"a",i<6?presets[profile()][i]:extra[i-6]);}
 int tint(int i){return p.getInt(k(i)+"c",profile()==6&&i<6?new int[]{0,2,1,3,4,5}[i]:i%3);}
 String title(int i){if(i>=6&&i<=8)return titles[i-6];String s=p.getString(k(i)+"n","");return s.isEmpty()?actionName(action(i)):s;}
 String symbol(int i){if(i>=6&&i<=8)return new String[]{"MUSIC","SUN","WOD"}[i-6];return p.getString(k(i)+"s",symbols[action(i)]);}
 int wheel(int i){return i;}
 boolean auto(){return autoNow;}
 static volatile boolean autoNow;
 int color(int i){return action(i)==22?(auto()?0xff68debd:0xffa1adbd):colors[tint(i)];}
 String display(int i){return action(i)==22&&symbol(i).equals("AUTO")?(auto()?"GG ON":"AUTO"):symbol(i);}
 static final String BIKE="studio.tinywerk.pureerg.control";
 static boolean linked(Context c){
  return c.getPackageManager().checkSignatures(c.getPackageName(),BIKE)==android.content.pm.PackageManager.SIGNATURE_MATCH;
 }
 static boolean sendBike(Context c,int key){
  if(key<45||key>49||!linked(c))return false;
  c.sendBroadcast(new Intent(BIKE+".DECK").setPackage(BIKE).putExtra("key",key).putExtra("at",android.os.SystemClock.elapsedRealtime()));
  return true;
 }

 String actionName(int n){return Tracks.song(n)?Tracks.title(this,n-50):names[n];}
 String shortName(int n){return Tracks.song(n)?p.getString("songKey"+(n-50),shortNames[n]):shortNames[n];}
 String caption(int i){
  int a=action(i);String own=p.getString(k(i)+"n","").trim();
  return !own.isEmpty()?own:a==22&&auto()?"GG PÅ":shortName(a);
 }
 String app(int i){return p.getString(k(i)+"app","");}
 String stamp(){return profile()+":"+timerOpen+":"+auto()+":"+p.getInt("revision",0);}
 void changed(){p.edit().putInt("revision",p.getInt("revision",0)+1).apply();}
 int slot(int key){
  if(Panel.dial(key))return key>=0x90?9:key>=0x60?11:10;
  for(int i=0;i<keys.length;i++)if(keys[i]==key)return i;
  return -1;
 }
 int mapped(int i,boolean turn){return p.getInt((turn?"rot":"tap")+i,turn?new int[]{0x91,0x51,0x61}[i-9]:keys[i]);}
 int route(int raw){
  boolean turn=Panel.dial(raw);
  for(int i=turn?9:6;i<12;i++){
   int match=mapped(i,turn);
   if(turn&&(raw&254)==(match&254))return new int[]{0x90,0x50,0x60}[i-9]+(raw==match?1:0);
   if(!turn&&raw==match)return keys[i];
  }
  return raw;
 }
 boolean bind(int i,int raw,boolean turn){
  if(turn!=Panel.dial(raw)||i<(turn?9:6)||i>11)return false;
  for(int j=turn?9:6;j<12;j++){
   int match=mapped(j,turn);
   if(turn?(raw&254)==(match&254):raw==match){
    String prefix=turn?"rot":"tap";
    p.edit().putInt(prefix+j,mapped(i,turn)).putInt(prefix+i,raw).apply();
    return true;
   }
  }
  return false;
 }
 int resolve(int key){
  for(int i=0;i<keys.length;i++)if(keys[i]==key)return action(i);
  if(!Panel.dial(key))return 0;
  int w=wheel(key>=0x90?0:key>=0x60?2:1);
  if(w==2)return (key&1)==0?11:13;return w==0?((key&1)==0?14:16):((key&1)==0?23:24);
 }
 void set(int i,int a,int color,String icon,String name){
  String key=k(i);
  p.edit().putInt(key+"a",a).putInt(key+"c",color).putString(key+"s",icon).putString(key+"n",name.trim()).apply();
 }
 void reset(){
  SharedPreferences.Editor e=p.edit();
  for(String key:p.getAll().keySet())if(key.startsWith("p"+profile()+"."))e.remove(key);
  e.apply();
 }
}

