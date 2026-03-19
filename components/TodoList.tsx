import { useState, useEffect } from 'react'
import { supabase } from '../utils/supabase'

export function TodoList() {
  const [todos, setTodos] = useState<any[]>([])

  useEffect(() => {
    async function getTodos() {
      const { data: todos } = await supabase.from('todos').select()

      if (todos) {
        setTodos(todos)
      }
    }

    getTodos()
  }, [])

  return (
    <div className="p-4 bg-white rounded-lg shadow">
      <h2 className="text-xl font-bold mb-4">Todos</h2>
      <ul>
        {todos.map((todo) => (
          <li key={todo.id} className="mb-2">{todo.name}</li>
        ))}
      </ul>
    </div>
  )
}
