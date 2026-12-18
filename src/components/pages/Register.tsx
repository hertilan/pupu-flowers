export default function Register() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="w-full max-w-md">
        <h1 className="text-3xl font-bold text-center mb-8">Register</h1>
        <form className="space-y-4">
          <div>
            <label className="block text-sm font-medium">Full Names</label>
            <input type="text" className="bg-background text-foreground w-full border rounded px-3 py-2" />
          </div>
          <div>
            <label className="block text-sm font-medium">Email</label>
            <input type="email" className="bg-background text-foreground w-full border rounded px-3 py-2" />
          </div>
          <div>
            <label className="block text-sm font-medium">Password</label>
            <input type="password" className="bg-background text-foreground w-full border rounded px-3 py-2" />
          </div>
          <button className="w-full bg-primary text-white py-2 rounded">Create Account</button>
        </form>
      </div>
    </div>
  );
}
