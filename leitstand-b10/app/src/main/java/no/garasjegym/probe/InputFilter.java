package no.garasjegym.probe;
import java.nio.ByteBuffer;
import java.util.*;
final class InputFilter {
 static final int[] keys={1,2,3,4,5,6,0x25,0x30,0x31,0x33,0x35,0x34};
 final boolean[] down=new boolean[256];
 final long[] seen=new long[256];
 final int[] counts=new int[256];
 final ArrayDeque<String> lines=new ArrayDeque<>();
 int raw,accepted,suppressed,releases,dial,other,latest=-1;
 InputFilter(){Arrays.fill(seen,-1000);}
 void accept(ByteBuffer b,int n,long now){
  raw++;
  if(n<11||b.get(0)!=65||b.get(1)!=67||b.get(2)!=75||b.get(5)!=79||b.get(6)!=75){other++;return;}
  int key=b.get(9)&255, state=b.get(10)&255;
  if(key==0){other++;return;}
  long dt=now-seen[key];boolean fresh=seen[key]<0;
  seen[key]=now;
  boolean button=false;
  for(int code:keys) if(code==key) button=true;
  int k=key&254;
  String msg;
  if(k==0x50||k==0x60||k==0x90){
   dial++;msg=(key%2==0?"Venstre":"Høgre")+" · rå";
  }else if(!button||state>1){other++;msg="Ukjend";}
  else if(state==0){releases++;down[key]=false;msg="Slepp";}
  else {
    if(down[key]||dt<180){suppressed++;msg="Filtrert";}
    else {accepted++;counts[key]++;latest=key;msg="Trykk +1";}
    down[key]=true;
  }
  lines.addFirst(String.format(Locale.ROOT,"%02X %02X  %-12s %s",key,state,msg,fresh?"":("+"+dt+" ms")));
  if(lines.size()>7)lines.removeLast();
 }
 String summary(){
   StringBuilder s=new StringBuilder();
   s.append("USB ").append(raw).append("  ·  Slepp ").append(releases).append("  ·  Filtrert ").append(suppressed)
    .append("\nHjulrapportar ").append(dial).append("  ·  Andre ").append(other).append("\n");
   for(String line:lines)s.append("\n").append(line);
   return s.toString();
 }
}
