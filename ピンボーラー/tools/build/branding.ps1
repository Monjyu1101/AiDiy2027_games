$ErrorActionPreference='Stop'
Add-Type -TypeDefinition @'
using System;
using System.IO;
using System.Collections.Generic;
using System.ComponentModel;
using System.Runtime.InteropServices;
public static class GameBranding {
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError=true)]
  private static extern IntPtr LoadLibraryExW(string file, IntPtr reserved, uint flags);
  [DllImport("kernel32.dll", SetLastError=true)]
  private static extern bool FreeLibrary(IntPtr module);
  private delegate bool NameVisitor(IntPtr module, IntPtr type, IntPtr name, IntPtr arg);
  private delegate bool LangVisitor(IntPtr module, IntPtr type, IntPtr name, ushort language, IntPtr arg);
  [DllImport("kernel32.dll", SetLastError=true)]
  private static extern bool EnumResourceNamesW(IntPtr module, IntPtr type, NameVisitor visitor, IntPtr arg);
  [DllImport("kernel32.dll", SetLastError=true)]
  private static extern bool EnumResourceLanguagesW(IntPtr module, IntPtr type, IntPtr id, LangVisitor visitor, IntPtr arg);
  [DllImport("kernel32.dll", CharSet=CharSet.Unicode,SetLastError=true)]
  private static extern IntPtr BeginUpdateResourceW(string file,bool remove);
  [DllImport("kernel32.dll", SetLastError=true)]
  private static extern bool UpdateResourceW(IntPtr h,IntPtr type,IntPtr id,ushort lang,byte[] data,uint len);
  [DllImport("kernel32.dll", SetLastError=true)]
  private static extern bool EndUpdateResourceW(IntPtr h,bool discard);
  private static List<int[]> Find(IntPtr module,int type) {
    var ids=new List<int[]>();
    EnumResourceNamesW(module,(IntPtr)type,delegate(IntPtr m,IntPtr t,IntPtr name,IntPtr arg){
      if(name.ToInt64()>=0 && name.ToInt64()<65536)
        EnumResourceLanguagesW(m,t,name,delegate(IntPtr lib,IntPtr tag,IntPtr n,ushort lang,IntPtr a) {
          ids.Add(new int[]{name.ToInt32(),lang});
          return true;
        },IntPtr.Zero);
      return true;
    },IntPtr.Zero);
    if(ids.Count==0)ids.Add(new int[]{1,1033});
    return ids;
  }
  private static void Write(IntPtr h,int type,int id,int lang,byte[] data) {
    if(!UpdateResourceW(h,(IntPtr)type,(IntPtr)id,(ushort)lang,data,(uint)data.Length))throw new Win32Exception();
  }
  public static void Stamp(string exe,string ico,string version) {
    var input=File.ReadAllBytes(ico);
    var metadata=File.ReadAllBytes(version);
    int count=BitConverter.ToUInt16(input,4);
    var group=new byte[6+14*count];
    Array.Copy(input,group,6);
    var module=LoadLibraryExW(exe,IntPtr.Zero,2);
    if(module==IntPtr.Zero)throw new Win32Exception();
    List<int[]> icons,versions;
    try {
      icons=Find(module,14);
      versions=Find(module,16);
    } finally {FreeLibrary(module);}
    var h=BeginUpdateResourceW(exe,false);
    if(h==IntPtr.Zero)throw new Win32Exception();
    try {
      foreach(int[] target in icons) {
        for(int i=0;i<count;i++) {
          int off=6+16*i;
          int len=BitConverter.ToInt32(input,off+8), start=BitConverter.ToInt32(input,off+12);
          var png=new byte[len];
          Array.Copy(input,start,png,0,len);
          Array.Copy(input,off,group,6+14*i,12);
          Array.Copy(BitConverter.GetBytes((ushort)(701+i)),0,group,18+14*i,2);
          Write(h,3,701+i,target[1],png);
        }
        Write(h,14,target[0],target[1],group);
      }
      foreach(int[] target in versions) Write(h,16,target[0],target[1],metadata);
    } catch {EndUpdateResourceW(h,true);throw;}
    if(!EndUpdateResourceW(h,false))throw new Win32Exception();
    string message = "[OK] Windows の製品情報とアイコン（"+count+" サイズ）を更新しました。";
    if (!Console.IsOutputRedirected && Environment.GetEnvironmentVariable("NO_COLOR")==null)
      message = "\u001b[94m"+message+"\u001b[0m";
    Console.WriteLine(message);
  }
}
'@
[GameBranding]::Stamp($env:GAME_EXE,$env:GAME_ICON,$env:GAME_VERSION)
