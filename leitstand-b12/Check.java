package no.garasjegym.probe;
import java.nio.ByteBuffer;
class Check {
 static void feed(InputFilter f,int key,int state,long ms){
  byte[] b={65,67,75,0,0,79,75,0,0,(byte)key,(byte)state};
  f.accept(ByteBuffer.wrap(b),11,ms);
 }
 static void ok(boolean b){if(!b)throw new AssertionError();}
 public static void main(String[] args){
  for(boolean keep:new boolean[]{true,false}){
   java.util.List<String> ops=java.util.Arrays.asList(Panel.start(keep));
   ok(ops.contains("CONNECT")&&ops.get(ops.size()-1).equals("STP")&&ops.contains("CLE")!=keep);
  }
  for(int up:new int[]{0x50,0x51,0x60,0x61,0x90,0x91}){
    ok(Panel.action(Panel.route(up,up))==6&&Panel.action(Panel.route(up^1,up))==4);
    ok(Panel.route(1,up)==1&&Panel.route(0x30,up)==0x30);
    java.util.Set<Integer> mapped=new java.util.HashSet<>();
    for(int raw:new int[]{0x50,0x51,0x60,0x61,0x90,0x91})mapped.add(Panel.route(raw,up));
    ok(mapped.size()==6);
  }
  InputFilter f=new InputFilter();
  feed(f,0x35,0,0);feed(f,0x34,1,1);feed(f,0x34,0,15);feed(f,0x34,1,30);feed(f,0x34,0,45);
  ok(f.raw==5&&f.accepted==1&&f.suppressed==1&&f.releases==3);
  feed(f,0x34,1,500);feed(f,0x34,1,1900);feed(f,0x35,1,1901);ok(f.accepted==3);
  feed(f,0x91,1,1902);feed(f,0x91,0,1903);ok(f.dial==2&&f.accepted==3);
  f.accept(ByteBuffer.allocate(3),3,2000);feed(f,0x34,0,2100);ok(f.other==1);
  for(int k:InputFilter.keys){InputFilter t=new InputFilter();for(int i=0;i<5;i++){feed(t,k,1,1000*i);feed(t,k,0,1000*i+100);}ok(t.accepted==5&&t.counts[k]==5);}
  byte[] jpg=new byte[1555];jpg[1554]=72;java.util.List<byte[]> packets=Panel.image(6,jpg);ok(packets.size()==3);byte[] a=packets.get(0);ok(a[0]==67&&a[5]==66&&a[10]==6&&a[11]==19&&a[12]==6);ok(packets.get(2)[530]==72&&packets.get(2)[531]==0);ok(Panel.image(1,new byte[1024]).size()==2);ok(Panel.action(0x91)==6&&Panel.action(0x90)==4&&Panel.action(0x33)==5&&Panel.action(0x30)==2&&Panel.action(0x60)==4&&Panel.action(0x51)==6);System.out.println("B12 checks passed");
 }
}
