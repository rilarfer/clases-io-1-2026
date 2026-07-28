"""
Formulación del Problema de las 8 Reinas como un Modelo de Programación Lineal Entera (PLE 0-1)
Obtención de las 92 soluciones mediante Gurobi Solution Pool.

Curso: Investigación de Operaciones I
Profesor: Ricardo Jesús Largaespada Fernández

Requisitos:
    pip install gurobipy
"""

import gurobipy as gp
from gurobipy import GRB

def resolver_y_obtener_las_92_soluciones(N=8):
    print("=" * 70)
    print(f"  PROBLEMA DE LAS {N} REINAS - PROGRAMACIÓN LINEAL ENTERA (0-1)")
    print("  BÚSQUEDA EXHAUSTIVA DE LAS 92 SOLUCIONES CON GUROBI SOLUTION POOL")
    print("=" * 70)
    
    # 1. Crear el modelo de optimización
    model = gp.Model(f"{N}_Reinas_PLE_Pool")
    
    # Configurar Solution Pool para almacenar TODAS las 92 soluciones factibles
    model.Params.PoolSearchMode = 2  # Búsqueda exhaustiva de soluciones factibles
    model.Params.PoolSolutions = 100 # Capacidad del pool

    # 2. Definir variables binarias de decisión x[i, j] in {0, 1}
    x = model.addVars(N, N, vtype=GRB.BINARY, name="x")

    # 3. Función objetivo: Maximizar reinas colocadas
    model.setObjective(x.sum(), GRB.MAXIMIZE)

    # 4. Restricciones del Modelo
    # A) Exactamente una reina por fila
    for i in range(N):
        model.addConstr(gp.quicksum(x[i, j] for j in range(N)) == 1, name=f"Fila_{i}")

    # B) Exactamente una reina por columna
    for j in range(N):
        model.addConstr(gp.quicksum(x[i, j] for i in range(N)) == 1, name=f"Columna_{j}")

    # C) Máximo una reina por diagonal principal (i - j = k)
    for k in range(-(N - 1), N):
        model.addConstr(
            gp.quicksum(x[i, j] for i in range(N) for j in range(N) if i - j == k) <= 1,
            name=f"Diag_{k}"
        )

    # D) Máximo una reina por anti-diagonal (i + j = k)
    for k in range(2 * N - 1):
        model.addConstr(
            gp.quicksum(x[i, j] for i in range(N) for j in range(N) if i + j == k) <= 1,
            name=f"AntiDiag_{k}"
        )

    # 5. Resolver el modelo con Gurobi Optimizer
    model.optimize()

    # 6. Extraer las 92 soluciones encontradas por Gurobi Solution Pool
    num_soluciones = model.SolCount
    print("\n" + "=" * 70)
    print(f" STATUS: ¡Se encontraron exitosamente {num_soluciones} soluciones distintas!")
    print("=" * 70 + "\n")

    # Mostrar las primeras 5 soluciones en consola como muestra
    muestras = min(5, num_soluciones)
    print(f" Mostrando las primeras {muestras} soluciones del pool:\n")
    
    for s in range(muestras):
        model.Params.SolutionNumber = s
        print(f"--- Solución {s+1} de {num_soluciones} ---")
        print("    " + " ".join([f"C{j+1}" for j in range(N)]))
        for i in range(N):
            row_str = f"F{i+1} " + " ".join([" 👑 " if x[i, j].Xn > 0.5 else " · " for j in range(N)])
            print(row_str)
        print()

    print(f"Se han obtenido las {num_soluciones} soluciones completas en el objeto 'model'.")

if __name__ == "__main__":
    resolver_y_obtener_las_92_soluciones(N=8)
