from arme import *
A=Arme(sys.argv[1]); T=A.mat('blade'); g=[318,413,510,605,702,797,893,990]
A.add(T,-.075,6,*[box(x-9,480,x+9,1210) for x in g])                                  # gorges de la poignée
A.add(T,-.05,4,rond(1207,1087,19)); A.add(T,.045,3,rond(1207,1087,12))                  # rivet du pommeau
A.add(T,-.09,3,ovale(1012,533,100,42)); A.add(T,-.025,5,pave(22,500,150,650,6),pave(24,28,72,190,8),pave(152,54,282,152,8))
A.add(T,-.03,6,poly((330,300),(1110,315),(1130,340),(850,398),(300,410),r=8))          # plat creusé près du dos
A.add(T,-.02,2,trait(5,[(630,130),(618,195)]),trait(5,[(780,205),(765,255)]),trait(5,[(205,320),(180,365)]),trait(4,[(120,275),(165,355)]))
A.biseau(.10,1); A.biseau(.014,0); A.finir(sys.argv[2])
