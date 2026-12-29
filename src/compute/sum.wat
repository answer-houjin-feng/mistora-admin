(module
  (memory (export "memory") 1 1)

  ;; Sum unsigned 32-bit cents from the scratch page at byte offset zero.
  (func (export "sum") (param $length i32) (result i64)
    (local $index i32)
    (local $total i64)

    (block $done
      (loop $next
        (br_if $done (i32.ge_u (local.get $index) (local.get $length)))
        (local.set $total
          (i64.add (local.get $total)
            (i64.load32_u (i32.mul (local.get $index) (i32.const 4)))))
        (local.set $index (i32.add (local.get $index) (i32.const 1)))
        (br $next)))

    (local.get $total)))
