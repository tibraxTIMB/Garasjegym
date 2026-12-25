package no.garasjegym.start;

final class WheelSetup {
 final int[] codes=new int[6];
 int step;
 Runnable update;
 boolean done(){return step==6;}
 String prompt(){
  if(done())return "Alle tre hjula er lagra.";
  String name=new String[]{"det store hjulet","venstre småhjul","høgre småhjul"}[step/2];
  return (step+1)+" / 6   ·   "+(step%2==0?"Vri "+name+" eitt hakk mot høgre.":"Trykk på "+name+".");
 }
 boolean take(int raw){
  if(done())return false;
  if(step%2==0){
   if(!Panel.dial(raw))return false;
   for(int i=0;i<step;i+=2)if((codes[i]&254)==(raw&254))return false;
  }else{
   if(raw<0x33||raw>0x35)return false;
   for(int i=1;i<step;i+=2)if(codes[i]==raw)return false;
  }
  codes[step++]=raw;return true;
 }
 void save(Deck d){
  if(!done())return;
  android.content.SharedPreferences.Editor e=d.p.edit();
  for(int i=0;i<3;i++)e.putInt("rot"+(9+i),codes[2*i]).putInt("tap"+(9+i),codes[2*i+1]);
  boolean[] used=new boolean[3];
  for(int j=6;j<=8;j++)for(int k=6;k<=8;k++)if(d.mapped(j,false)==Deck.keys[k])used[k-6]=true;
  for(int j=6;j<=8;j++)if(d.mapped(j,false)>=0x33)
   for(int k=6;k<=8;k++)if(!used[k-6]){e.putInt("tap"+j,Deck.keys[k]);used[k-6]=true;break;}
  e.apply();
 }
}

