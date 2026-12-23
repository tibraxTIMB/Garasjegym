package no.garasjegym.probe;
import java.nio.ByteBuffer;
class Check {
 static void feed(InputFilter f,int key,int state,long ms){
  byte[] b={65,67,75,0,0,79,75,0,0,(byte)key,(byte)state};
  f.accept(ByteBuffer.wrap(b),11,ms);
 }
 static void ok(boolean b){if(!b)throw new AssertionError();}
 public static void main(String[] args){
  InputFilter f=new InputFilter();
  feed(f,0x35,0,0);feed(f,0x34,1,1);feed(f,0x34,0,15);feed(f,0x34,1,30);feed(f,0x34,0,45);
  ok(f.raw==5&&f.accepted==1&&f.suppressed==1&&f.releases==3);
  feed(f,0x34,1,500);feed(f,0x34,1,1900);feed(f,0x35,1,1901);ok(f.accepted==3);
  feed(f,0x91,1,1902);feed(f,0x91,0,1903);ok(f.dial==2&&f.accepted==3);
  f.accept(ByteBuffer.allocate(3),3,2000);feed(f,0x34,0,2100);ok(f.other==1);
  for(int k:InputFilter.keys){InputFilter t=new InputFilter();for(int i=0;i<5;i++){feed(t,k,1,1000*i);feed(t,k,0,1000*i+100);}ok(t.accepted==5&&t.counts[k]==5);}
  System.out.println("B03 input checks passed");
 }
}
